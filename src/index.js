import dotenv from "dotenv"
import { app } from "./app.js";
import connect_DB from "./db/index.js";


// config the dotenv
dotenv.config({
    path: "./.env"
})


const PORT = process.env.PORT || 8001
connect_DB()
.then(() => {
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    })
})
.catch((err) => {
    console.log('MongoDB Connection Error', err);
})