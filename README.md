FinTrack — ML and AI Part of the Project
This module is responsible for machine learning and working with a local language model for the FinTrack mobile financial tracker built on Flutter. My role in the team is to implement paper receipt scanning from photos, a smart financial assistant, and basic expense analytics without relying on paid third-party APIs.

What This Module Can Do
1. Receipt Recognition from Photos
When a user takes a photo of a receipt in the app, the image is first checked for quality: if the photo is too dark or blurry, the system immediately prompts the user to take a clearer picture in better lighting.

Next, text in Ukrainian and English is extracted from the photo, after which the local language model identifies the store name, the list of items with prices, and selects an appropriate expense category. Even if a receipt is only partially recognized, at least one item is still returned so the user can manually edit it before saving it to the budget.

2. Local AI Assistant
The assistant runs on the Qwen 2.5 3B model via Ollama. To prevent the small model from making calculation mistakes or hallucinating numbers, all totals for income, expenses, balance, and remaining category budgets are first accurately calculated on the Python side, and the ready-made figures are passed to the model as facts.

Thanks to this, the assistant can provide brief and accurate answers to questions about spending, allocate a budget of a specific amount across categories, or deduct funds from a selected category.

3. Classical Machine Learning
In addition to the language model, the project uses several classical machine learning algorithms for financial tasks:

automatic determination of the expense category by product or store name based on text classification;

forecasting expenses for the next month and identifying trends using linear regression;

detecting unusually large or atypical purchases using statistical deviation methods.

Core Technologies
FastAPI — a lightweight server through which the Flutter mobile app communicates with the ML component.

OpenCV — checking the brightness and sharpness of receipt photos.

EasyOCR — text recognition from images in Ukrainian and English.

Ollama (Qwen 2.5 3B) — a local language model for structuring receipts and conversing with the user.

Scikit-learn — training the text category classifier and building expense forecasts.

Expense Categories
The model classifies purchases and builds budgets using the exact same categories used in the app: Groceries, Transport, Restaurants and Cafes, Shopping, Health, Entertainment, Education, Home, and Other.

Folder File Structure
Main server file — handles requests from the app for receipt scanning, assistant chat, category detection, and expense forecasting.

Receipt processing module — checks photo quality, extracts text, and generates a list of items with prices.

Assistant module — calculates real user statistics and constructs the prompt for the local model.

Machine learning module — contains algorithms for expense classification, forecasting, and anomaly detection.

Dependencies file — a list of libraries required to run the service.

General Setup Flow
For full functionality on a computer, you need to install Ollama and download the Qwen 2.5 3B model, then install the Python libraries and start the local server. The Android mobile app connects to this server locally over the network or via an emulator and sends receipt photos and financial queries.