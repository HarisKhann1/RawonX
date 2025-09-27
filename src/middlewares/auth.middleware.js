import jwt from "jsonwebtoken"
import { User } from "../models/user.models.js"
import { ApiError } from "../utils/ApiError.js"
import { asyncHandler } from "../utils/asyncHandler.js"


export const verifyJWT = asyncHandler(async (req, _, next) => {
    // Extract token from cookies or Authorization header
    const token = req.cookies.accessToken || req.header("Authorization")?.replace("Bearer ", "")
    console.log(token);
    
    if (!token) {
        throw new ApiError(401, "unauthorized, No token provided")
    }

    // decode the token
    try {
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)

        const user = await User.findById(decodedToken?._id).select("-password -refreshToken")
        if (!user) {
            throw new ApiError(401, "unauthorized, User not found")
        }

        // Attach user to request object
        req.user = user

        // transform the control to the controller now middleware is done
        next()
    } catch (error) {
        throw new ApiError(401, "unauthorized, Invalid access token")
    }
})