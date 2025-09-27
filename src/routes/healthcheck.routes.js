import { Router } from "express";
import {healthcheck} from "../controllers/healthcheck.controllers.js"

// router is a function that creates a new router object
// and is used to define routes in an Express application
const router = Router()

// Define a route for the root path ("/") that responds with the healthcheck function
router.route("/").get(healthcheck) 

export default router