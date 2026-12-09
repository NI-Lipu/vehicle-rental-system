import { pool } from "../../config/db";

//Create Vehicle
const createVehicle = async (payload: Record<string, unknown>) => {
  
  const {
    vehicle_name,
    type,
    registration_number,
    daily_rent_price,
    availability_status,
  } = payload;
  const result = await pool.query(
    `
    INSERT INTO Vehicles(vehicle_name, type, registration_number, daily_rent_price, availability_status)
    VALUES($1, $2, $3, $4, $5)
    RETURNING id, vehicle_name, type, registration_number, daily_rent_price, availability_status`,
    [
      vehicle_name,
      type,
      registration_number,
      daily_rent_price,
      availability_status,
    ],
  );
  return result.rows[0];
};

const getVehicle = async () => {
    const result = await pool.query(`SELECT * FROM vehicles`);
    return result;
}

//Get all Vehicle
export const vehicleService = {
  createVehicle,
  getVehicle
};
