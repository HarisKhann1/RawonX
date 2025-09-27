import express from "express"
import cors from "cors"
import cookieParser from "cookie-parser"
import {errorHandler} from "./middlewares/error.middleware.js"

const app = express()

// Middleware to enable CORS (Cross-Origin Resource Sharing) for all routes
//  This allows the server to accept requests from different origins, which is useful for APIs that are accessed from web applications hosted on different domains.
app.use(
    cors({
        origin: process.env.CORS_ORIGINS,
        credentials: true
    })
)

// common middleware
//  Adds middleware to parse incoming JSON requests with a payload size limit of 16kb.
app.use(express.json({ limit: "16kb"})) 
app.use(express.urlencoded({ extended: true, limit: "16kb"}))
app.use(express.static("public")) // for serving static file
app.use(cookieParser())

// import routes
import healthCheckRouter from "./routes/healthcheck.routes.js"
import userRouter from "./routes/registerUser.routes.js"


// routes
app.use("/api/v1/healthcheck", healthCheckRouter)
app.use("/api/v1/users", userRouter)
// app.use("/api/v1/users", userRouter)


// errors at the end
app.use(errorHandler)
export { app }