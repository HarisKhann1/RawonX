import mongoose, {Schema} from "mongoose";

const subscriptionSchema = new Schema(
    {
        subscriber: {
            // the account that has subscribe another channel - like I have subscriber Mr.beast
            type: Schema.Types.ObjectId,
            ref: "User"
        },
        channel: {
            //channel subscriber - like different people subscribe my channel (my followers)
            type: Schema.Types.ObjectId, 
            ref: "User"
        }
    },
    {
        timestamps: true
    }
)

export const Subscription = mongoose.model("Subscription", subscriptionSchema)