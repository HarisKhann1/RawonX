// multer is used to handle the file (image,vieo,pdf etc)
import multer from "multer";

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './public/temp') // file will be store temp in public/temp folder
  },
  /* 
  file name when sotring the file
  file name will be like fieldname-uniqueSuffix */
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() // example: date
    // cb(null, file.fieldname + '-' + uniqueSuffix)
    cb(null, file.originalname) 
  }
})

const upload = multer({ storage: storage })
export {upload}