require('dotenv').config();
const express = require('express');
const app = express();
const bcrypt = require('bcrypt');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const multer = require('multer');
const path = require('path');

const PORT = process.env.PORT || 3000;
const SECRET_KEY = process.env.SECRET_KEY;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const USERS_FILE = './users.json';
const PRODUCTS_FILE = './products.json';

app.use(express.json());
app.use(cors({
  origin: 'http://localhost:8100',
  credentials: true
}));

app.use('/uploads', express.static('uploads'));

const saveUsers = () => fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
const saveProducts = () => fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2));

let users = fs.existsSync(USERS_FILE) ? JSON.parse(fs.readFileSync(USERS_FILE)) : [];
let products = fs.existsSync(PRODUCTS_FILE) ? JSON.parse(fs.readFileSync(PRODUCTS_FILE)) : [];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// sign up / registration and authentication
app.post('/api/signup', async (req, res) => {
  const { firstName, lastName, email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and pass are required" });
  }

  const existingUser = users.find(u => u.email === email);
  if (existingUser) return res.status(400).json({ message: "User exist!" });

  const hashedPassword = await bcrypt.hash(password, 10);

  let role = 'user';
  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    role = 'admin';
  }

  const newUser = { firstName, lastName, email, password: hashedPassword, role };
  users.push(newUser);
  saveUsers();

  res.status(201).json({ message: "User registered", role });
});

// login
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  const user = users.find(u => u.email === email);
  if (!user) return res.status(401).json({ message: "Wrong email" });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ message: "Wrong pass" });

  const token = jwt.sign({ email: user.email, role: user.role }, SECRET_KEY, { expiresIn: '1h' });

  res.json({ message: "Login successful", token, role: user.role, firstName: user.firstName });
});

// adding new products
app.post('/api/products', upload.single("image"), (req, res) => {
  console.log(req, 'reqPOST');

  const { name, description, price } = req.body;

  if (!req.file) {
    return res.status(400).json({ message: "Image is required" });
  }

  const newProduct = {
    id: Date.now(),
    name,
    description,
    price,
    imageUrl: `http://localhost:${PORT}/uploads/${req.file.filename}`
  };

  products.push(newProduct);
  saveProducts();

  res.status(201).json({ message: "Product added", product: newProduct });
});

// get all products
app.get('/api/products', (req, res) => {
  res.json(products);
});

// delete product
app.delete('/api/products/:id', (req, res) => {
  console.log(req, 'reqDELETE');

  const { id } = req.params;
  const productId = parseInt(id);

  const productIndex = products.findIndex(product => product.id === productId);
  if (productIndex === -1) {
    return res.status(404).json({ message: "Product not found" });
  }

  products.splice(productIndex, 1);
  saveProducts();

  res.json({ message: "Product deleted successfully" });
});

// edit product
app.put('/api/products/:id', upload.single("image"), (req, res) => {
  const { id } = req.params;
  const productId = parseInt(id);

  const existingProduct = products.find(product => product.id === productId);
  if (!existingProduct) {
    return res.status(404).json({ message: "Product not found" });
  }

  const { name, description, price } = req.body;
  existingProduct.name = name || existingProduct.name;
  existingProduct.description = description || existingProduct.description;
  existingProduct.price = price || existingProduct.price;

  if (req.file) {
    existingProduct.imageUrl = `http://localhost:${PORT}/uploads/${req.file.filename}`;
  }

  saveProducts();

  res.json({ message: "Product updated", product: existingProduct });
});

app.get('/', (req, res) => {
  res.send("Backend radi");
});

app.listen(PORT, () => {
  console.log(`Server radi na portu ${PORT}`);
});
