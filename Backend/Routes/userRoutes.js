import express from "express";
import {
    createMyAddress,
    deactivateMyAccount,
    deleteMyAddress,
    getMyAddresses,
    getMyProfile,
    setMyDefaultAddress,
    updateMyAddress,
    updateMyProfile,
    updateMyProfileImage
} from "../Controllers/userController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";
import { uploadImage } from "../Middlware/uploadMiddleware.js";
import { getUserDashboard } from "../Controllers/userDashboardController.js";

const router = express.Router();

router.use(protect, authorize("user"));

router.get("/me/dashboard", getUserDashboard);
router.get("/me", getMyProfile);
router.put("/me", updateMyProfile);
router.put("/me/profile-image", uploadImage("image"), updateMyProfileImage);
router.post("/me/deactivate", deactivateMyAccount);

router.get("/me/addresses", getMyAddresses);
router.post("/me/addresses", createMyAddress);
router.put("/me/addresses/:addressId", updateMyAddress);
router.delete("/me/addresses/:addressId", deleteMyAddress);
router.put("/me/addresses/:addressId/default", setMyDefaultAddress);

export default router;
