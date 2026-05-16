const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const { createRemoteJWKSet, jwtVerify } = require("jose-cjs");

dotenv.config();
const uri = process.env.MONGODB_URI;
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const JWKS = createRemoteJWKSet(
  new URL(new URL(`${process.env.CLIENT_URL}/api/auth/jwks`)),
);
const verifyToken = async (req, res, next) => {
  const authHeader = req?.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const { payload } = await jwtVerify(token, JWKS);
    console.log("Token Verified Payload:", payload);
    next();
  } catch (error) {
    return res.status(403).json({ message: "Forbidden" });
  }
};

async function run() {
  try {
    // await client.connect();
    const db = client.db("wanderlust");
    const destinationCollection = db.collection("destination");

    const bookingCollection = db.collection("booking");

    app.get("/featured", async (req, res) => {
      try {
        const result = await destinationCollection
          .find()
          .sort({ _id: -1 }) 
          .limit(3)
          .toArray();
        res.json(result);
      } catch (error) {
        res
          .status(500)
          .json({ error: "Failed to fetch featured destinations" });
      }
    });
    // ১. সব ডেটা পাওয়ার জন্য
    app.get("/destination", async (req, res) => {
      const result = await destinationCollection.find().toArray();
      res.json(result);
    });

    // ২. ডেটা অ্যাড (POST) করার জন্য (এটি আপনার image_57d5de.jpg এররটি ঠিক করবে)
    app.post("/destination", verifyToken, async (req, res) => {
      try {
        const destination = req.body;
        const result = await destinationCollection.insertOne(destination);
        res.status(201).json(result);
      } catch (error) {
        res.status(500).json({ error: "Failed to add destination" });
      }
    });

    // ৩. নির্দিষ্ট একটি ডেটা আইডি দিয়ে পাওয়ার জন্য
    app.get("/destination/:id", verifyToken, async (req, res) => {
      const { id } = req.params;
      const result = await destinationCollection.findOne({
        _id: new ObjectId(id),
      });
      res.json(result);
    });

    // ৪. ডেটা আপডেট (PATCH) করার জন্য (image_830c44.png লজিক অনুযায়ী)
    //meddlewar
    app.patch("/destination/:id", verifyToken, async (req, res) => {
      const { id } = req.params;
      const updatedData = req.body;
      delete updatedData._id;
      const result = await destinationCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updatedData },
      );

      res.json(result);
    });

    // ৫. ডেটা ডিলিট করার জন্য
    app.delete("/destination/:id", async (req, res) => {
      const { id } = req.params;
      const result = await destinationCollection.deleteOne({
        _id: new ObjectId(id),
      });
      res.json(result);
    });

    app.get("/booking/:userId", async (req, res) => {
      const { userId } = req.params;

      const result = await bookingCollection
        .find({
          userId: userId,
        })
        .toArray();

      res.json(result);
    });

    app.post("/booking", verifyToken, async (req, res) => {
      const bookingData = req.body;
      const result = await bookingCollection.insertOne(bookingData);
      res.json(result);
    });

    app.delete("/booking/:bookingId", verifyToken, async (req, res) => {
      const { bookingId } = req.params;
      const result = await bookingCollection.deleteOne({
        _id: new ObjectId(bookingId),
      });
      res.json(result);
    });

    console.log("Connected to MongoDB successfully!");
  } catch (error) {
    console.error("MongoDB Error:", error);
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Server is running!");
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
