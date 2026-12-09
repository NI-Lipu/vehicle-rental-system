import { Request, Response } from "express";
import { vehicleService } from "./vehicle.service";

//Create Vehicle
const createVehicle = async (req: Request, res: Response) => {
  
  try {
    const result = await vehicleService.createVehicle(req.body);
    return res.status(201).json({
      success: true,
      message: "Vehicle created successfully",
      data: result,
    });
  } catch (err: any) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }
};

//Get all Vehicle
const getVehicle = async (req: Request, res: Response) => {
    try {
        const result = await vehicleService.getVehicle();
        res.status(200).json({
            success: true,
            "message": "Vehicles retrieved successfully",
            data: result.rows
        })

    } catch (err: any) {
        console.error("Error get all vehicle:", err);
        return res.status(500).json({
            success: false,
            message: "Error get all vehicle",
            error: err.message
        })
    }
}

export const vehicleController = {
  createVehicle,
  getVehicle
};
