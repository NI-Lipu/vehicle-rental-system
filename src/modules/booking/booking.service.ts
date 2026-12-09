import { pool } from "../../config/db";


//Create Booking
const createBooking = async (
    payload: Record<string, unknown>,
    user: { id: number; role: "admin" | "customer" }
) => {
    const { customer_id, vehicle_id, rent_start_date, rent_end_date } = payload;

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Get vehicle
        const result = await client.query(
            `SELECT vehicle_name, daily_rent_price, availability_status
             FROM vehicles
             WHERE id = $1`,
            [vehicle_id]
        );

        if (result.rows.length === 0) {
            return null;
        }

        const vehicle = result.rows[0];

        if (vehicle.availability_status !== "available") {
            return false;
        }

        // Calculate days and total price
        const startDate = new Date(rent_start_date as string);
        const endDate = new Date(rent_end_date as string);

        const days =
            (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);

        if (days <= 0) {
            throw new Error("Invalid rent date range");
        }

        const totalPrice = Math.ceil(days) * Number(vehicle.daily_rent_price);

        // Determine customer_id safely
        const bookingCustomerId =
            user.role === "customer" ? user.id : (customer_id as number);

        // Insert booking
        const bookingResult = await client.query(`
            INSERT INTO bookings (
                customer_id,
                vehicle_id,
                rent_start_date,
                rent_end_date,
                total_price,
                status
            )
            VALUES ($1, $2, $3, $4, $5, 'active')
            RETURNING *
            `,
            [bookingCustomerId, vehicle_id, rent_start_date,
                rent_end_date, totalPrice]
        );

        // Update vehicle status
        await client.query(
            `UPDATE vehicles
             SET availability_status = 'booked'
             WHERE id = $1`,
            [vehicle_id]
        );

        await client.query("COMMIT");

        return {
            ...bookingResult.rows[0],
            vehicle: {
                vehicle_name: vehicle.vehicle_name,
                daily_rent_price: vehicle.daily_rent_price,
            }
        };
    } catch (err: any) {
        await client.query("ROLLBACK");
        throw err;
    } finally {
        client.release();
    }
};


export const bookingService={
    createBooking
}