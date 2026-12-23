import express from 'express'
import { getAnimals, createAnimal, getAnimalsById,
         updateAnimal, deleteAnimal, getFeaturedAnimals,
         getPopularAnimals, getMarketplaceLocations,
         getMarketplaceCategories,
         getRecommendedAnimals, getSimilarAnimals,
         createSellerAnimal, getSellerAnimals, getSellerAnimal,
         updateSellerAnimal, updateSellerAnimalAvailability, updateSellerAnimalStatus,
         deleteSellerAnimal, getPendingSellerAnimals,
         reviewSellerAnimal} from '../Controllers/animalController.js';

import { protect } from '../Middlware/authMiddleware.js';
import { authorize } from '../Middlware/authMiddleware.js';
import { uploadListingImages } from '../Middlware/uploadMiddleware.js';

const router = express.Router();

router.get('/featured', getFeaturedAnimals);
router.get('/popular', getPopularAnimals);
router.get('/locations', getMarketplaceLocations);
router.get('/recommended', getRecommendedAnimals);
router.get('/categories', getMarketplaceCategories);
router.get('/search', getAnimals);
router.get('/filter', getAnimals);
router.get('/seller/mine', protect, authorize("seller"), getSellerAnimals);
router.post('/seller', protect, authorize("seller"), uploadListingImages, createSellerAnimal);
router.get('/seller/:id', protect, authorize("seller"), getSellerAnimal);
router.put('/seller/:id', protect, authorize("seller"), uploadListingImages, updateSellerAnimal);
router.patch('/seller/:id/status', protect, authorize("seller"), updateSellerAnimalStatus);
router.patch('/seller/:id/availability', protect, authorize("seller"), updateSellerAnimalAvailability);
router.delete('/seller/:id', protect, authorize("seller"), deleteSellerAnimal);
router.get('/admin/pending', protect, authorize("admin"), getPendingSellerAnimals);
router.patch('/admin/:id/review', protect, authorize("admin"), reviewSellerAnimal);
router.get('/:id/similar', getSimilarAnimals);

router.get('/', getAnimals);

router.get('/:id', getAnimalsById);

router.put('/:id', protect, authorize("admin"), uploadListingImages, updateAnimal);

router.delete('/:id', protect, authorize("admin"), deleteAnimal);

router.post('/', protect, authorize("admin"), uploadListingImages, createAnimal);


export default router