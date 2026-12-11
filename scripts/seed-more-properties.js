/**
 * scripts/seed-more-properties.js
 *
 * Adds 5 more sample properties to your database, each with a generated
 * placeholder photo embedded as base64 (no AWS S3 required, same approach
 * as scripts/seed-property.js).
 *
 * USAGE:
 *   1. Make sure MONGODB_URI is set in your .env.local.
 *   2. Change LANDLORD_EMAIL below to a real user account in your Users
 *      collection if you want these to show up under a specific landlord's
 *      "My Properties" dashboard tab.
 *   3. Run:  node scripts/seed-more-properties.js
 *
 * Safe to re-run — it updates existing entries (matched by title) instead
 * of creating duplicates.
 */

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

function loadEnvLocal() {
    const envPath = path.join(__dirname, "..", ".env.local");
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, "utf-8").split("\n");
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const idx = trimmed.indexOf("=");
        if (idx === -1) continue;
        const key = trimmed.slice(0, idx).trim();
        let value = trimmed.slice(idx + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = value;
    }
}
loadEnvLocal();

// ---- CHANGE THIS to a real landlord account email in your DB ----
const LANDLORD_EMAIL = "leviofficial009@gmail.com";

const PropertySchema = new mongoose.Schema(
    {
        title: { type: String, required: true, unique: true },
        description: { type: String },
        property_type: {
            type: String,
            enum: ["apartment", "condo", "studio", "villa", "hotel", "resort"],
            required: true,
        },
        location: { type: String, required: true },
        city: { type: String, required: true },
        postal_code: { type: String, required: true },
        bedrooms: { type: Number },
        bathrooms: { type: Number },
        area_sqft: { type: Number },
        price_per_month: { type: Number },
        price_per_night: { type: Number },
        amenities: [String],
        images: [String],
        rooms: [
            {
                name: { type: String, required: true },
                price_per_night: { type: Number },
                price_per_month: { type: Number },
                capacity: { type: Number, required: true },
                count: { type: Number, required: true, default: 1 },
                bedrooms: { type: Number, default: 1 },
                bathrooms: { type: Number, default: 1 },
                area_sqft: { type: Number, default: 0 },
                amenities: [String],
                images: [String],
                available: { type: Boolean, default: true },
            },
        ],
        status: {
            type: String,
            enum: ["available", "rented", "maintenance"],
            default: "available",
        },
        furnishing_status: {
            type: String,
            enum: ["furnished", "semi-furnished", "unfurnished"],
            default: "unfurnished",
        },
        rental_type: {
            type: String,
            enum: ["long_term", "short_term"],
            default: "long_term",
        },
        landlord_email: { type: String, required: true },
        offer: {
            enabled: { type: Boolean, default: false },
            required_duration: { type: Number },
            discount_percentage: { type: Number },
        },
        rating: { type: Number, default: 0 },
        review_count: { type: Number, default: 0 },
        verification_status: {
            type: String,
            enum: ["pending", "verified", "delegated", "failed"],
            default: "pending",
        },
        co_host_email: { type: String },
    },
    { timestamps: true }
);

function imageDataUri(filename) {
    const imagePath = path.join(__dirname, "..", "seed-assets", filename);
    const imageBase64 = fs.readFileSync(imagePath).toString("base64");
    return `data:image/png;base64,${imageBase64}`;
}

const PROPERTIES = [
    {
        title: "Ananta Valley Resort",
        description: "A scenic hillside resort with lush greenery, perfect for a peaceful getaway.",
        property_type: "resort",
        location: "Sector 24",
        city: "Gandhinagar",
        postal_code: "382024",
        bedrooms: 1,
        bathrooms: 1,
        area_sqft: 120,
        price_per_night: 12000,
        rental_type: "short_term",
        furnishing_status: "furnished",
        amenities: ["WiFi", "Swimming Pool", "Restaurant", "Garden View"],
        images: [imageDataUri("ananta-valley-resort.png")],
        status: "available",
        rating: 4.5,
        review_count: 32,
        verification_status: "verified",
    },
    {
        title: "Cozy Downtown Apartment",
        description: "A modern 2BHK apartment close to the city center, ideal for long-term stays.",
        property_type: "apartment",
        location: "Navrangpura Main Road",
        city: "Ahmedabad",
        postal_code: "380009",
        bedrooms: 2,
        bathrooms: 2,
        area_sqft: 950,
        price_per_month: 18000,
        rental_type: "long_term",
        furnishing_status: "semi-furnished",
        amenities: ["WiFi", "Elevator", "Parking", "Security"],
        images: [imageDataUri("cozy-downtown-apartment.png")],
        status: "available",
        rating: 4.3,
        review_count: 12,
        verification_status: "verified",
    },
    {
        title: "Lakeview Villa",
        description: "A spacious private villa with a lake view, great for families or group stays.",
        property_type: "villa",
        location: "Kankaria Lake Road",
        city: "Ahmedabad",
        postal_code: "380022",
        bedrooms: 4,
        bathrooms: 3,
        area_sqft: 3200,
        price_per_night: 15500,
        rental_type: "short_term",
        furnishing_status: "furnished",
        amenities: ["WiFi", "Private Pool", "Garden", "Parking", "Air Conditioning"],
        images: [imageDataUri("lakeview-villa.png")],
        status: "available",
        rating: 4.9,
        review_count: 41,
        verification_status: "verified",
    },
    {
        title: "GIFT City Business Hotel Room",
        description: "A comfortable business-friendly hotel room near GIFT City, well-suited for short work trips.",
        property_type: "hotel",
        location: "GIFT City",
        city: "Gandhinagar",
        postal_code: "382355",
        bedrooms: 1,
        bathrooms: 1,
        area_sqft: 350,
        price_per_night: 4200,
        rental_type: "short_term",
        furnishing_status: "furnished",
        amenities: ["WiFi", "Room Service", "Air Conditioning", "Work Desk"],
        images: [imageDataUri("giftcity-hotel-room.png")],
        status: "available",
        rating: 4.4,
        review_count: 9,
        verification_status: "verified",
    },
    {
        title: "Riverside Condo",
        description: "A well-maintained condo unit with a riverside view, close to shopping and dining.",
        property_type: "condo",
        location: "Sabarmati Riverfront",
        city: "Ahmedabad",
        postal_code: "380001",
        bedrooms: 3,
        bathrooms: 2,
        area_sqft: 1400,
        price_per_month: 32000,
        rental_type: "long_term",
        furnishing_status: "furnished",
        amenities: ["WiFi", "Gym", "Elevator", "Parking", "Security"],
        images: [imageDataUri("riverside-condo.png")],
        status: "available",
        rating: 4.6,
        review_count: 21,
        verification_status: "verified",
    },
].map((p) => ({ ...p, landlord_email: LANDLORD_EMAIL }));

async function main() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        console.error("MONGODB_URI is not set. Add it to your .env.local first.");
        process.exit(1);
    }

    await mongoose.connect(uri);
    console.log("Connected to MongoDB.");

    const Property = mongoose.models.Property || mongoose.model("Property", PropertySchema);

    for (const propertyData of PROPERTIES) {
        const existing = await Property.findOne({ title: propertyData.title });
        if (existing) {
            await Property.updateOne({ _id: existing._id }, propertyData);
            console.log(`Updated existing property "${propertyData.title}" (${existing._id}).`);
        } else {
            const created = await Property.create(propertyData);
            console.log(`Created property "${created.title}" (${created._id}).`);
        }
    }

    await mongoose.disconnect();
    console.log("Done.");
}

main().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
});
