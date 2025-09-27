import mongoose, {Schema} from "mongoose";

const likeSchema = new Schema(
    {
        // like for the 'video', 'comment', 'tweet' other will be null
        video: {
            type: Schema.Types.ObjectId,
            ref: "Video"
        },
        comment: {
            type: Schema.Types.ObjectId,
            ref: "Comment"
        },
        tweet: {
            type: Schema.Types.ObjectId,
            ref: "Tweet"
        },
        likedBy: {
            type: Schema.Types.ObjectId,
            ref: "User"
        },
    },
    {
        timestamps: true
    }
)


export const Like = mongoose.model("Like", likeSchema)