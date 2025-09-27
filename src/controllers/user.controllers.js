import {asyncHandler} from "../utils/asyncHandler.js" // asyncHandler (try catch)
import {ApiError} from "../utils/ApiError.js" // Error API
import { User } from "../models/user.models.js" // User Model
import {uploadOnCloudinary, deleteFromCloudinary} from "../utils/cloudinary.js"
import {ApiResponse} from "../utils//ApiResponse.js"
import jwt from "jsonwebtoken"
import mongoose, { Query } from "mongoose"

// helper function to generate access and refresh tokens
const generateAccessAndRefreshTokens = async (userId) => {
    try {
        const user = await User.findById(userId)
        
        // if user didnot exist throw error
        if (!user) {
            throw new ApiError(404, "User not found")
        }
    
        const accessToken = user.generateAccessToken() // generate access token
        const refreshToken = user.generateRefreshToken() // generate refresh token
        
        // save the refresh token in the user model
        user.refreshToken = refreshToken
        await user.save({
            validateBeforeSave: false // we don't want to validate the user model again
        })
    
        return {accessToken, refreshToken}
    } catch (error) {

        throw new ApiError(500, "Something went wrong while generating the access and refresh tokens")
    }
}

// User Registration
const registerUser = asyncHandler(async (req, res) => {
    const {fullName, email, username, password} = req.body

    // validation
    if (
        [fullName,email,username,password].some((field) => (field ?? "").trim() === "")
    ) {
        throw new ApiError(400, "All fields are required")
    }

    // logic: if the user already exist
    const existedUser = await User.findOne(
        {
            $or: [{ username }, { email }] // $or operator checks if either username or email matches
        }
    )
    if (existedUser) {
        throw new ApiError(409, "User with this username or email already exists")
    }

    // logic: for files comming up throw multer
    const avatarLocalPath = req.files?.avatar?.[0]?.path
    const coverLocalPath = req.files?.coverImage?.[0]?.path
    console.log();
    
    if (!avatarLocalPath) {
        throw new ApiError(400, "Avatar file is missing.")
    }

    // logic: for to upload files on cloudinary
    let avatar;
    try {
        avatar = await uploadOnCloudinary(avatarLocalPath);
        console.log("upload avatar", avatar);
    } catch (error) {
        console.log("error uploading avatar", error);
        throw new ApiError(500, "Failed to upload avatar")
    }

    let coverImage;
    try {
        coverImage = await uploadOnCloudinary(coverLocalPath);
        console.log("upload coverImage", avatar);
    } catch (error) {
        console.log("error uploading coverImage", error);
        throw new ApiError(500, "Failed to upload cover image")
    }


    // now upload the data on mongoDB
    try {
        const user = await User.create(
            {
                fullname: fullName,
                avatar: avatar.url,
                avatarPublicId: avatar.public_id,
                coverImage: coverImage?.url || "",
                coverImagePublicId: coverImage?.public_id || "",
                email,
                password,
                username: username.toLowerCase()
            }
        )
    
        // query whether a user gets register or not // select means exclude 
        const createdUser = await User.findById(user.id).select(
            "-password -refreshToken"
        )
        if (!createdUser) {
            throw new ApiError(500, "Something went wrong while registering a user.")
        }
    
        // finally return the response to the frontend
        res.status(201).json(new ApiResponse(201, createdUser, "User registered successfully."))
    } catch (error) {
        console.log("User creation failed")
        // delete the avatar in cloudinary if the user creation failed
        if (avatar) {
            await deleteFromCloudinary(avatar.public_id)
        }
        // delete the coverImage in cloudinary if the user creation failed
        if (coverImage) {
            await deleteFromCloudinary(coverImage.public_id)
        }

        throw new ApiError(500, "Something went wrong while registering a user and images were deleted")
    }
})

// User login
const loginUser = asyncHandler(async (req, res) => {
    // get data from the body
    const {email, username, password} = req.body
    
    // validation
    if (!email) {
        throw new ApiError(400, "Email is Required")
    }

    // check that user exist or not based on email or username
    const user = await User.findOne({
        $or: [{email}, {username}]
    })

    if (!user) {
        throw new ApiError(404, "User not found")
    }

    const isPasswordValid = await user.isPasswordCorrect(password)

    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid Password")
    }

    // if the crediential is valid now its time to generate the access and refresh token
    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id)

    // get the details of the loggedin user except password and refresh token
    const loggedInUser = await User.findById(user._id).select("-password -refreshToken")

    if (!loggedInUser) {
        throw new ApiError(500, "Something went wrong while logging in the user")
    }

    // option for the cookie
    const options = {
        httpOnly: true, // cookie is not accessible from the client side
        secure: process.env.NODE_ENV === "production", // cookie is only sent over https in production
    }

    // finally send the response
    res.status(200)
        .cookie("refreshToken", refreshToken, options)
        .cookie("accessToken", accessToken, options)
        .json(new ApiResponse(
            200, 
            { user: loggedInUser, accessToken, refreshToken }, 
            "User logged in successfully"
        ))
})

// generate fresh access token when the access token is expired
const refreshAccessToken = asyncHandler(async (req, res) => {
    // get the incoming refresh token from cookie or the body (in mobile case)
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken

    if (!incomingRefreshToken) {
        throw new ApiError(401, "Refresh token is required")
    }

    try {
        // decode the incomming token so that we get the _id from there
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )

        // get the user by _id from the incoming refresh token
        const user = await User.findById(decodedToken?._id)
        if (!user) {
            throw new ApiError(401, "Invalid refresh token")
        }

        // validation of the incomming refresh token with the database
        if (incomingRefreshToken !== user?.refreshToken) {
            throw new ApiError(401, "Invalid refresh token")
        }

        const options = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production'
        }

        const {accessToken, refreshToken: newRefreshToken} = await generateAccessAndRefreshTokens(user._id)

        return res
            .status(200)
            .cookie("accessToken", accessToken, options)
            .cookie("refreshToken", newRefreshToken, options)
            .json(new ApiResponse(
                200,
                {
                    accessToken,
                    refreshToken: newRefreshToken,
                },
                "Access token refreshed successfully"
            ));

    } catch (error) {
        throw new ApiError(500, "something went wrong while refreshing access token")
    }
})

// logout user
const logoutUser = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                refreshToken: undefined // set the refresh token to undefined
            }
        },
        {
            new: true, // return the updated user
        }
    )

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
    }

    return res
        .status(200)
        .clearCookie("accessToken", options) // clear the access token cookie
        .clearCookie("refreshToken",options) // clear the refresh token cookie
        .json(new ApiResponse(200, {}, "User logged out successfully"))
})


// update password
const changeCurrentPassword = asyncHandler(async (req, res) => {
    const {oldPassword, newPassword} = req.body

    const user = await User.findById(req.user?._id)
    const isPasswordValid = await user.isPasswordCorrect(oldPassword)

    if (!isPasswordValid) {
        throw new ApiError(401, "Old password is incorrect")
    }

    user.password = newPassword;
    user.save({
        validateBeforeSave: false
    });

    return res.status(200)
        .json( new ApiResponse(
            200,
            {},
            "Password changed successful"
        ))
})

// get current user
const getCurrentUser = asyncHandler(async (req, res) => {
    return res.status(200).json(
        new ApiResponse(
            200,
            req.user,
            "Current user detials"
        )
    )
})

// update account details like email or more
const updateAccountDetails = asyncHandler(async (req, res) => {
    const {fullname, email} = req.body

    if (!fullname && !email) {
        throw new ApiError(400, "fullname or email are required")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id, 
        {
            $set: {
                fullname,
                email
            }
        },
        {new: true} // return the updated user
    ).select("-refreshToken -password")

    return res.status(200).json(
        new ApiResponse(
            200,
            user,
            "Account details updated successfully"
        )
    )
    
    
})

// update user avatar
const updateUserAvatar = asyncHandler(async (req, res) => {
    const avatarLocalPath = req.file?.path
    
    if (!avatarLocalPath) {
        throw new ApiError(400, "Avatar file is missing")
    }

    // delete the old avatar from cloudinary
    const avatarPublicId = await User.findById(req.user?._id).select("avatarPublicId")
    console.log("avatarPublicId", avatarPublicId);
    if (avatarPublicId) {
        await deleteFromCloudinary(avatarPublicId.avatarPublicId);
    }

    // upload the new avatar on cloudinary
    const cloudinaryresponse = await uploadOnCloudinary(avatarLocalPath);
    if (!cloudinaryresponse.url) {
        throw new ApiError(500, "Something went wrong while updating the avatar on cloudinary")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                avatar: cloudinaryresponse.url,
                avatarPublicId: cloudinaryresponse.public_id
            }
        },
        {
            new: true
        }
    ).select("-refreshToken -password")

    return res.status(200).json(new ApiResponse(
        200,
        user,
        "Avatar updated successully"
    ))
})

// update user cover image
const updateUserCoverImage = asyncHandler(async (req, res) => {
    const coverImageLocalPath = req.file?.path

    if (!coverImageLocalPath) {
        throw new ApiError(400, "Cover Image is required")
    }

    // delete the old avatar from cloudinary
    const coverImagePublicId = await User.findById(req.user?._id).select("coverImagePublicId")
    if (coverImagePublicId) {
        await deleteFromCloudinary(coverImagePublicId.coverImagePublicId);
    }

    const cloudinaryresponse = await uploadOnCloudinary(coverImageLocalPath)

    if (!cloudinaryresponse.url) {
        throw new ApiError(500, "Somthing went wrong while updating the cover Image")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                coverImage: cloudinaryresponse.url,
                coverImagePublicId: cloudinaryresponse.public_id
            }
        },
        {
            new: true
        }
    ).select("-refreshToken -password")

    return res.status(200).json(
        new ApiResponse(
            200,
            user,
            "Cover Image is updated successully"
        )
    )
})

// aggregation piplines start
// Get user channel profile
const userChannelProfile = asyncHandler(async (req, res) => {
    const {username} = req.params
    
    const channel = await User.aggregate(
        [
            {
                // match the user in the db and pass user details to next pipline
                $match: {
                    username: username?.toLowerCase()
                }
            },
            {
                 // get user audience/subscribers
                 $lookup: {
                    from: "subscriptions",
                    localField: "_id",
                    foreignField: "channel",
                    as: "myFollowers"
                 }   
            },
            {
                 // get the channel the username has subscribeTo
                 $lookup: {
                    from: "subscriptions",
                    localField: "_id",
                    foreignField: "subscriber",
                    as: "subscribedTo"
                 }   
            },
            {
                $addFields: {
                    subscribersCount: {
                        $size: "$myFollowers"
                    },
                    channelSubscriptedToCount: {
                        $size: "$subscribedTo"
                    },
                    // bool - when we visit to someone channel we see subscribe button - if you subscribed that channel donot show button else show
                    isSubscribed: {
                        $cond: {
                            if: { $in: [req.user?._id, "$myFollowers.subscriber"] }, // check if the given user id is in myFollowers.subscriber
                            then: true, // match that username return true
                            else: false // else return false
                        }
                    }
                }
            },
            {
                $project: {
                    fullname: 1,
                    username: 1,
                    email: 1,
                    avatar: 1,
                    coverImage: 1,
                    subscribersCount: 1,
                    channelSubscriptedToCount: 1,
                    isSubscribed: 1
                }
            }
        ]
    )

    if (channel.length === 0) {
        throw new ApiError(404, "Channel not found")
    }

    // debug log
    // console.log("channel", channel);

    // return the channel profile
    return res.status(200).json(
        new ApiResponse(
            200,
            channel[0], // since we are using $match it will return only one document
            "Channel profile fetched successfully"
        )
    )
})

// get user watch history
const getWatchHistory = asyncHandler(async (req, res) => {
    const user = await User.aggregate(
        [
            {
                $match: {
                    _id: new mongoose.Types.ObjectId(req.user?._id)
                }
            },
            {
                $lookup: {
                    from: "videos",
                    localField: "watchHistory",
                    foreignField: "_id",
                    as: "watchHistory",
                    // add nested piplines to get the info of each video owner
                    pipeline: [
                        {
                            $lookup: {
                                from: "users",
                                localField: "owner",
                                foreignField: "_id",
                                as: "owner",
                                // another nested piplines that will only get the below mention fileds
                                pipeline: [
                                    {
                                        $project: {
                                            fullname: 1,
                                            username: 1,
                                            avatar: 1
                                        }
                                    }
                                ]
                            }
                        },
                        {
                            $addFields: {
                                owner: {
                                    $arrayElemAt: ["$owner", 0]  // get the first element of the owner array
                                }
                            }
                        }
                    ]
                }
            }
        ]
    )

    if (user.length === 0) {
        throw new ApiError(404, "Cannot find user watch history")   
    }

    // debug log
    console.log("user watch history", user);

    return res.status(200).json(
        new ApiResponse(
            200,
            user[0].watchHistory, // since we are using $match it will return only one document
            "User watch history fetched successfully"
        )
    )

})


export {
    registerUser,
    loginUser, 
    refreshAccessToken,
    logoutUser,
    changeCurrentPassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    userChannelProfile,
    getWatchHistory
}