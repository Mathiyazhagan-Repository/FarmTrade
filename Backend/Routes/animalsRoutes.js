import express from 'express'
import { getAnimals, createAnimal, getAnimalsById,
         updateAnimal, deleteAnimal, searchAnimals, 
         filterAnimals} from '../Controllers/animalController.js';

import { protect } from '../Middlware/authMiddleware.js';
import { authorize } from '../Middlware/authMiddleware.js';
import { uploadImage } from '../Middlware/uploadMiddleware.js';

const router = express.Router();

router.get('/search',searchAnimals)

router.get('/filter',filterAnimals)


router.get('/', getAnimals);

router.get('/:id', getAnimalsById)

router.put('/:id', protect, authorize("admin"), updateAnimal)

router.delete('/:id', protect, authorize("admin"),deleteAnimal)

router.post('/', protect, authorize("admin"),uploadImage('image'),createAnimal)


export default router