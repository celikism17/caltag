# Third-party notices

## Photo food recognition

- **CLIP ViT-B/32** — OpenAI, MIT License (https://github.com/openai/CLIP).
  ONNX export used at runtime: `Xenova/clip-vit-base-patch32` on Hugging Face (MIT). The model is downloaded
  to the user's device on first use; it is not stored in this repository.
- **TurkishFoods-25** — `yunusserhat/TurkishFoods-25` on Hugging Face, Apache License 2.0.
  Only derived numeric data is shipped (`public/models/food-prototypes.json`: 16 averaged image embeddings per dish).
  No photos from the dataset are included in this repository or the app.
- **Transformers.js** (`@huggingface/transformers`) and **ONNX Runtime Web** (`onnxruntime-web`) — Apache License 2.0 / MIT.

## Food data

- Built-in food values: approximate averages compiled for Caltag.
- Branded products: **Open Food Facts** (https://world.openfoodfacts.org), Open Database License (ODbL).
