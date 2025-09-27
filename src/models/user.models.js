import mongoose, {Schema} from "mongoose";
import bcrypt from "bcrypt"
import jwt from 'jsonwebtoken'

const userSchema = new Schema(
    {
        username: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        fullname: {
            type: String,
            required: true,
            trim: true,
            index: true
        },
        avatar: {
            type: String, // cloudinary url
            required: true
        },
        avatarPublicId: {
            type: String, // avatart public id from cloudinary
            required: true
        },
        coverImage: {
            type: String, // cloudinary url
        },
        coverImagePublicId: {
            type: String, // cover iamge public id from cloudinary
            required: true
        },
        watchHistory: [
            {
                // result: ["2244",1122, 4434, 3323,1234,] array of the video id
                type: Schema.Types.ObjectId, // the type will be of the object id whoose id ? Video
                ref: "Video" // Video 
            }
        ],
        password: {
            type: String,
            required: [true, "password is required"],
        },
        refreshToken: {
             type: String
        }
    },
    {
        // mongodb will automatically create two field (createdAt, updatedAt)
        timestamps: true
    }
)

// hook in mongoose the middleware 
// Mongoose pre-save hook to hash password before saving user document
userSchema.pre("save", async function(next) {
    // Only hash the password if it has been modified (or is new)
    if (!this.isModified("password")) return next();
    // Hash the password with a salt round of 10
    this.password = await bcrypt.hash(this.password, 10);
    // Proceed to save
    next();
});

// another method for matching the password
userSchema.methods.isPasswordCorrect = async function (password) {
    // return true or false
    return await bcrypt.compare(password, this.password)
}

// JWT
userSchema.methods.generateAccessToken = function () {
    
    // short live access token 
    return jwt.sign(
        {_id: this._id, email: this.email, username: this.username, fullname: this.fullname}, 
        process.env.ACCESS_TOKEN_SECRET,
        {expiresIn: process.env.ACCESS_TOKEN_EXPIRY}
    )
}

// Now for the refresh token
userSchema.methods.generateRefreshToken = function () {
    
    // long live access token 
    return jwt.sign(
        {_id: this._id}, 
        process.env.REFRESH_TOKEN_SECRET,
        {expiresIn: process.env.REFRESH_TOKEN_EXPIRY}
    )
}
export const User = mongoose.model("User", userSchema)