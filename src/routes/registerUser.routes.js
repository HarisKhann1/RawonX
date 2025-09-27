import { Router } from "express";
import { 
    registerUser, 
    loginUser, 
    logoutUser, 
    refreshAccessToken, 
    changeCurrentPassword,
    getCurrentUser,
    userChannelProfile,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getWatchHistory,
} from "../controllers/user.controllers.js";
import {upload} from "../middlewares/multer.middleware.js"
import { verifyJWT } from "../middlewares/auth.middleware.js"; // middleware

 
const router = Router();

// unsecure route (any body can access it)

// first arugment is for multer and second is the registerUser controller
router.route("/register").post( 
    upload.fields([
        {
            name: "avatar",
            maxCount: 1
        },
        {
            name: "coverImage",
            maxCount: 1
        }
    ]),
    registerUser
)

router.route("/login").get(loginUser) // logout route
router.route("/access-token").post(refreshAccessToken) // refresh access token route


// secure route (only logged in users can access it)
router.route("/logout").post(verifyJWT, logoutUser) //logout route
router.route("/change-password").post(verifyJWT, changeCurrentPassword) // change password route
router.route("/current-user").get(verifyJWT, getCurrentUser) // get current user route
router.route("/update-account").patch(verifyJWT, updateAccountDetails) // update account details route
router.route("/channel/:username").get(verifyJWT, userChannelProfile) // get user channel profile route
router.route("/update-avatar").patch(verifyJWT, upload.single("avatar"), updateUserAvatar) // update user avatar route
router.route("/update-cover-image").patch(verifyJWT, upload.single("coverImage"), updateUserCoverImage) // update user cover image route
router.route("/watch-history").get(verifyJWT, getWatchHistory) // get user watch history route



export default router