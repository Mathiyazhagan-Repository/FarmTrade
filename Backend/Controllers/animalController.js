import jwt from 'jsonwebtoken'
import Animal from "../Models/Animal.js";


export const getAnimals = async (req, res) => {

    try {
        const animals = await Animal.find();

        const token = jwt.sign({ id: animals.id }, process.env.JWT_SECRET, { expiresIn: '1d' })

        res.status(200).json({
            success: true,
            count: animals.length,
            data: animals
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        })
    }

}

export const getAnimalsById = async (req, res) => {
    try {
        const animals = await Animal.findById(req.params.id)

        if (!animals) {
            return res.status(404).json({
                success: false,
                message: "Animal Not Found"
            });
        }

        res.status(200).json({
            success: true,
            data: animals
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
}

export const createAnimal = async (req, res) => {

    try {
            if(!req.file){
                return res.status(400).json({
                    success:false,
                    message:'Image is required'
                })
            }
        const animalData = { 
            ...req.body, 
            image: `/uploads/${req.file.filename}`
         }
        // req.file

        // {
        //   fieldname: "image",
        //   originalname: "cow.jpg",
        //   filename: "1723456789-cow.jpg",
        //   path: "uploads/1723456789-cow.jpg"
        // }
        const animal = await Animal.create(animalData);

        res.status(201).json({
            success: true,
            message: 'Animal Added Successfully',
            data: animal
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        })
    }
}

export const updateAnimal = async (req, res) => {
    try {
        const animals = await Animal.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        )

        if (!animals) {
            return res.status(404).json({
                success: false,
                message: "Animal Not Found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Animal Updated Successfully",
            data: animals
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
}

export const deleteAnimal = async (req, res) => {
    try {

        const animals = await Animal.findByIdAndDelete(req.params.id);

        if (!animals) {
            return res.status(404).json({
                success: false,
                message: "Animal Not Found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Animal Deleted Successfully"
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }
};

export const searchAnimals = async (req, res) => {
    try {
        const keyword = req.query.keyword || ""
        const animals = await Animal.find({
            $or: [
                {
                    title: { $regex: keyword, $options: "i" }
                },
                {
                    category: { $regex: keyword, $options: "i" }
                },
                {
                    location: { $regex: keyword, $options: "i" }
                }
            ]
        })
        res.status(200).json({
            success: true,
            count: animals.length,
            data: animals
        });
    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });

    }
}

export const filterAnimals = async (req, res) => {
    try {
        const { category, minPrice, maxPrice, location } = req.query;

        const filter = {}

        if (category) {
            filter.category = category
        }
        if (location) {
            filter.location = location;
        }
        if (minPrice || maxPrice) {

            filter.price = {}

            if (minPrice) {
                filter.price.$gte = Number(minPrice)
            }
            if (maxPrice) {
                filter.price.$lte = Number(maxPrice)
            }
        }

        console.log("Query:", req.query);
        console.log("Filter:", filter);

        const animals = await Animal.find(filter);

        res.status(200).json({
            success: true,
            count: animals.length,
            data: animals
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
}