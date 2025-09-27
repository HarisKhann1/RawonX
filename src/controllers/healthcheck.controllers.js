import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// async handler is used to cath if there is any error occured the handler
// will passed it to the express error middleware 
// and the new ApiResponse is used to standarized the response
const healthcheck = asyncHandler(async (req, res) => {
    return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    "ok",
                    "Health check passed"
                )
            )
})

export {healthcheck}