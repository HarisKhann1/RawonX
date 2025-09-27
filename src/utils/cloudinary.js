import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';  // file system
import dotenv from "dotenv"

dotenv.config()

 // Configuration
cloudinary.config({ 
    cloud_name: process.env.CLOUNDINARY_CLOUND_NAME, 
    api_key: process.env.CLOUNDINARY_API_KEY, 
    api_secret: process.env.CLOUNDINARY_API_SECRET 
});

const uploadOnCloudinary = async (localFIlePath, deleteImageID=null) => {
    try {
        // return null if there is no file
        if (!localFIlePath) return null

        // upload file on cloudinary
        const response = await cloudinary.uploader.upload(
            localFIlePath,
            {
                resource_type: "auto"
            }
        )

        console.log("File uploaded on cloudinary", response.url);
        // once the file is upload delete the file from our server
        fs.unlinkSync(localFIlePath)
        
        return response 
    } catch (error) {
        fs.unlinkSync(localFIlePath)
        return null
    }
}

const deleteFromCloudinary = async (publicId) => {
    try {
       const result =  await cloudinary.uploader.destroy(publicId)
       console.log("Cloudinary delete result", result);
       
       console.log("Deleted from cloudinary", publicId);
       
    } catch (error) {
        console.log("Error deleting from cloudinary", error);
        return null
    }
}

export {uploadOnCloudinary, deleteFromCloudinary}