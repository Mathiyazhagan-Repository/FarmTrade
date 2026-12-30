import express from "express";
import {
    createSellerOnboarding,
    getSellerAccount,
    getSellerStatus,
    updateSellerAccount
} from "../Controllers/sellerOnboardingController.js";
import { getSellerDashboard } from "../Controllers/sellerDashboardController.js";
import { getSellerEarnings } from "../Controllers/sellerEarningsController.js";
import {
    addSellerBusinessImages,
    getSellerProfile,
    removeSellerProfileImage,
    removeSellerBusinessImage,
    updateSellerBusiness,
    updateSellerLocation,
    updateSellerProfile
} from "../Controllers/sellerProfileController.js";
import { updateProfileImage } from "../Controllers/authController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";
import { uploadImage, uploadListingImages } from "../Middlware/uploadMiddleware.js";
import {
    createSellerAnimal,
    deleteSellerAnimal,
    getSellerAnimal,
    getSellerAnimals,
    updateSellerAnimal,
    updateSellerAnimalStatus
} from "../Controllers/animalController.js";
import {
    getSellerEnquiries,
    getEnquiry,
    updateSellerEnquiry,
    getSellerPurchaseRequests,
    getSellerPurchaseRequest,
    updateSellerPurchaseRequest
} from "../Controllers/enquiryController.js";
import {
    confirmSellerCashReceived,
    getSellerOrder,
    getSellerOrders,
    updateSellerOrder
} from "../Controllers/sellerOrderController.js";

const router = express.Router();

router.get("/dashboard", protect, authorize("seller"), getSellerDashboard);
router.get("/earnings", protect, authorize("seller"), getSellerEarnings);
router.get("/profile", protect, authorize("seller"), getSellerProfile);
router.put("/profile", protect, authorize("seller"), updateSellerProfile);
router.put("/profile/image", protect, authorize("seller"), uploadImage("image"), updateProfileImage);
router.delete("/profile/image", protect, authorize("seller"), removeSellerProfileImage);
router.put("/business", protect, authorize("seller"), updateSellerBusiness);
router.put("/location", protect, authorize("seller"), updateSellerLocation);
router.post("/business/images", protect, authorize("seller"), uploadListingImages, addSellerBusinessImages);
router.delete("/business/images", protect, authorize("seller"), removeSellerBusinessImage);
router.post("/onboarding", protect, createSellerOnboarding);
router.get("/me", protect, getSellerAccount);
router.put("/me", protect, updateSellerAccount);
router.get("/status", protect, getSellerStatus);
router.get("/listings", protect, authorize("seller"), getSellerAnimals);
router.post("/listings", protect, authorize("seller"), uploadListingImages, createSellerAnimal);
router.patch("/listings/:id/status", protect, authorize("seller"), updateSellerAnimalStatus);
router.get("/listings/:id", protect, authorize("seller"), getSellerAnimal);
router.put("/listings/:id", protect, authorize("seller"), uploadListingImages, updateSellerAnimal);
router.delete("/listings/:id", protect, authorize("seller"), deleteSellerAnimal);
router.get("/enquiries", protect, authorize("seller"), getSellerEnquiries);
router.get("/enquiries/:id", protect, authorize("seller"), getEnquiry);
router.post("/enquiries/:id/respond", protect, authorize("seller"), updateSellerEnquiry);
router.patch("/enquiries/:id/status", protect, authorize("seller"), updateSellerEnquiry);
router.get("/purchase-requests", protect, authorize("seller"), getSellerPurchaseRequests);
router.get("/purchase-requests/:id", protect, authorize("seller"), getSellerPurchaseRequest);
router.post("/purchase-requests/:id/respond", protect, authorize("seller"), updateSellerPurchaseRequest);
router.patch("/purchase-requests/:id/status", protect, authorize("seller"), updateSellerPurchaseRequest);
router.get("/orders", protect, authorize("seller"), getSellerOrders);
router.get("/orders/:id", protect, authorize("seller"), getSellerOrder);
router.patch("/orders/:id", protect, authorize("seller"), updateSellerOrder);
router.put("/orders/:id/confirm-cash", protect, authorize("seller"), confirmSellerCashReceived);

export default router;
