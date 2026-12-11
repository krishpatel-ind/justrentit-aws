/**
 * scripts/seed-property.js
 *
 * Inserts the "Testing Other" studio property (the one shown in the
 * dev screenshot) into your MongoDB database, including its photo.
 *
 * USAGE:
 *   1. Make sure MONGODB_URI is set in your .env.local (same variable
 *      your app already uses in src/utils/db.js).
 *   2. Change LANDLORD_EMAIL below to an email that exists in your
 *      Users collection (so it shows up under "My Properties" for
 *      that account). If you skip this, the property is still created,
 *      it just won't be tied to a specific landlord dashboard.
 *   3. Run:  node scripts/seed-property.js
 *
 * The property photo is embedded directly as a base64 data URI
 * (from seed-assets/testing-other-studio.png), so it will render
 * immediately without needing AWS S3 configured. Once you have S3
 * set up, you can re-upload real photos through the Edit Property
 * page and they'll replace this placeholder image.
 */

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

// --- Minimal .env.local loader (no extra dependency needed) ---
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

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error(
      "MONGODB_URI is not set. Add it to your .env.local first."
    );
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB.");

  const Property =
    mongoose.models.Property || mongoose.model("Property", PropertySchema);

  const imagePath = path.join(
    __dirname,
    "..",
    "seed-assets",
    "testing-other-studio.png"
  );
  const imageBase64 = fs.readFileSync(imagePath).toString("base64");
  const imageDataUri = `data:image/png;base64,${imageBase64}`;

  const propertyData = {
    title: "Testing Other",
    description: "Studio space with professional lighting setup.",
    property_type: "studio",
    location: "A 23 Ashutoshnagar Society",
    city: "Ahmedabad",
    postal_code: "380000",
    bedrooms: 1,
    bathrooms: 1,
    area_sqft: 2000,
    price_per_night: 6998,
    rental_type: "short_term",
    furnishing_status: "furnished",
    amenities: ["Studio Lighting", "Backdrop", "Power Outlets"],
    images: [imageDataUri],
    landlord_email: LANDLORD_EMAIL,
    status: "available",
  };

  const existing = await Property.findOne({ title: propertyData.title });
  if (existing) {
    await Property.updateOne({ _id: existing._id }, propertyData);
    console.log(`Updated existing property "${propertyData.title}" (${existing._id}).`);
  } else {
    const created = await Property.create(propertyData);
    console.log(`Created property "${created.title}" (${created._id}).`);
  }

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
