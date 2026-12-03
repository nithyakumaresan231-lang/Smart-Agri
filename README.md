# 🌱 Smart Agriculture and Crop Health Monitoring System

An integrated smart agriculture platform combining Machine Learning, environmental monitoring, rule-based irrigation, and bilingual voice-based agricultural advisory to support intelligent crop health management and sustainable farming practices.

The system enables farmers to detect plant diseases through leaf images, monitor environmental conditions, manage farms, receive irrigation recommendations, and access agricultural guidance through both text and voice interactions in English and Tamil.

---

# 📌 Table of Contents

1. [Project Overview](#-project-overview)
2. [Problem Statement](#-problem-statement)
3. [Project Objectives](#-project-objectives)
4. [Key Features](#-key-features)
5. [System Architecture](#-system-architecture)
6. [Technology Stack](#-technology-stack)
7. [Machine Learning-Based Disease Detection](#-machine-learning-based-disease-detection)
8. [Smart Irrigation Management](#-smart-irrigation-management)
9. [Environmental Sensor Monitoring](#-environmental-sensor-monitoring)
10. [Bilingual Voice-Based Advisory](#-bilingual-voice-based-advisory)
11. [Farm Management](#-farm-management)
12. [Crop Health Advisory](#-crop-health-advisory)
13. [Reports and Analytics](#-reports-and-analytics)
14. [Project Structure](#-project-structure)
15. [Installation and Setup](#-installation-and-setup)
16. [Running the Application](#-running-the-application)
17. [API Documentation](#-api-documentation)
18. [Database](#-database)
19. [Future Enhancements](#-future-enhancements)
20. [Contributors](#-contributors)

---

# 🌾 Project Overview

Agriculture plays a significant role in the economy, but farmers frequently face challenges such as crop diseases, inefficient irrigation practices, changing environmental conditions, and limited access to timely agricultural guidance.

Traditional agricultural monitoring often depends on manual inspection and fixed irrigation schedules. These approaches can delay disease identification and lead to inefficient water usage.

The **Smart Agriculture and Crop Health Monitoring System** addresses these challenges through an integrated web-based platform that combines machine learning, environmental monitoring, and rule-based decision-making.

The application provides a centralized environment where farmers can:

- Identify plant diseases using leaf images.
- Monitor temperature, humidity, and soil moisture.
- Manage multiple farms and plots.
- Receive rule-based irrigation recommendations.
- Access crop health and environmental advisories.
- Interact with the advisory system in English and Tamil using voice.
- View historical sensor readings and agricultural reports.

The system aims to improve agricultural decision-making, promote efficient resource utilization, and make agricultural information more accessible.

---

# 🎯 Problem Statement

Farmers face several challenges in maintaining crop health and managing agricultural resources.

Some of the major challenges include:

1. **Delayed Disease Identification:** Manual identification of plant diseases can delay appropriate treatment.
2. **Inefficient Irrigation:** Fixed irrigation schedules may result in excessive or insufficient water usage.
3. **Limited Environmental Monitoring:** Continuous monitoring of soil moisture, temperature, and humidity is difficult without suitable monitoring systems.
4. **Lack of Integrated Agricultural Information:** Disease identification, irrigation management, and environmental monitoring are often handled separately.
5. **Language Accessibility:** Agricultural guidance may not always be easily accessible to farmers in their preferred language.

This project integrates these functionalities into a single platform to support smarter and more accessible agricultural management.

---

# 🎯 Project Objectives

- Develop an ML-based plant disease detection system.
- Provide centralized farm and plot management.
- Monitor important environmental parameters.
- Implement rule-based irrigation recommendations.
- Identify potential environmental stress conditions.
- Provide integrated crop health advisory information.
- Support English and Tamil voice-based agricultural interactions.
- Maintain historical monitoring records.
- Generate agricultural reports for better decision-making.

---

# 🚀 Key Features

## 1. Machine Learning-Based Disease Detection

- Upload plant leaf images for disease identification.
- Process images using a trained Random Forest classifier.
- Predict supported disease categories.
- Display disease prediction results.
- Provide relevant crop health advisory information.

## 2. Smart Irrigation Management

- Evaluate soil moisture and environmental conditions.
- Apply configurable rule-based irrigation logic.
- Generate irrigation recommendations.
- Identify potential water stress conditions.
- Support efficient water management.

## 3. Environmental Sensor Monitoring

- Monitor temperature.
- Monitor relative humidity.
- Monitor soil moisture.
- Support simulated sensor readings.
- Maintain historical sensor records.
- Visualize environmental trends through charts.

## 4. Bilingual Voice-Based Advisory

- English and Tamil language support.
- Speech-to-Text (STT).
- Text-to-Speech (TTS).
- Voice-based agricultural queries.
- Spoken agricultural recommendations.
- Improved accessibility for farmers.

## 5. Farm and Plot Management

- Create and manage farms.
- Maintain plot information.
- Organize agricultural monitoring data.
- Access farm-related information.

## 6. Integrated Crop Health Advisory

- Combine disease prediction and environmental information.
- Provide agricultural recommendations.
- Generate environmental alerts.
- Support informed crop management decisions.

## 7. Reports and Analytics

- Access historical agricultural records.
- Review sensor monitoring information.
- Generate agricultural reports.
- Track crop health and environmental conditions.

## 8. User Authentication and Profile Management

- User registration.
- Secure login.
- JWT-based authentication.
- Password hashing.
- Protected application routes.
- User profile management.

---

# 🏗️ System Architecture

The application follows a modular client-server architecture.

### Architecture Diagram

```text
                    USER
                      |
                      v
          +------------------------+
          |     REACT FRONTEND     |
          |                        |
          |  Dashboard             |
          |  Disease Detection     |
          |  Farm Management       |
          |  Irrigation            |
          |  Sensor Monitoring     |
          |  Voice Advisory        |
          |  Reports               |
          +------------------------+
                      |
                      |
                 REST APIs
                      |
                      v
          +------------------------+
          |    FASTAPI BACKEND     |
          |                        |
          | Authentication        |
          | Farm APIs              |
          | Prediction APIs        |
          | Sensor APIs            |
          | Irrigation APIs        |
          | Reports APIs           |
          +------------------------+
                      |
          +-----------+------------+
          |           |            |
          v           v            v
     +----------+ +----------+ +-----------+
     | MACHINE  | | RULE-    | | SENSOR    |
     | LEARNING | | BASED    | | SIMULATOR |
     | MODEL    | | SERVICES | | SERVICES  |
     +----------+ +----------+ +-----------+
          |           |            |
          +-----------+------------+
                      |
                      v
          +------------------------+
          |      DATABASE          |
          |                        |
          | User Information       |
          | Farm Information       |
          | Analysis Records       |
          | Sensor Readings        |
          +------------------------+
```

### Architecture Components

**Frontend Layer**

The React frontend provides the user interface and communicates with the backend through HTTP requests.

**Backend Layer**

FastAPI manages application logic, authentication, database operations, disease prediction, sensor monitoring, irrigation recommendations, and report generation.

**Machine Learning Layer**

The trained Random Forest classifier processes plant leaf images and predicts the corresponding disease category.

**Rule-Based Decision Layer**

Predefined agricultural rules evaluate environmental conditions and generate irrigation recommendations and alerts.

**Sensor Integration Layer**

Sensor-related services handle environmental readings, simulated sensor data, and monitoring operations.

**Voice Advisory Layer**

The bilingual advisory interface supports Speech-to-Text and Text-to-Speech interactions in English and Tamil.

**Database Layer**

SQLite is used for local application data persistence.

---

# 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Frontend Build Tool | Vite |
| Backend | Python, FastAPI |
| API Server | Uvicorn |
| Machine Learning | Scikit-learn, Random Forest |
| Additional ML Model | XGBoost |
| Image Processing | OpenCV |
| Data Processing | NumPy |
| Model Serialization | Joblib, Pickle |
| Database | SQLite |
| Authentication | JWT, Bcrypt |
| Voice Interaction | Speech-to-Text (STT), Text-to-Speech (TTS) |
| Language Support | English and Tamil |
| Version Control | Git and GitHub |

---

# 🤖 Machine Learning-Based Disease Detection

The system uses a trained **Random Forest Classifier** for plant disease identification.

The model processes an uploaded plant leaf image and predicts the corresponding disease category.

### Supported Disease Classes

The current model supports seven disease categories.

| S.No | Crop | Disease / Condition |
|---|---|---|
| 1 | Pepper | Bacterial Spot |
| 2 | Potato | Early Blight |
| 3 | Potato | Late Blight |
| 4 | Potato | Healthy |
| 5 | Tomato | Early Blight |
| 6 | Tomato | Late Blight |
| 7 | Tomato | Healthy |

### Disease Detection Workflow

```text
       Plant Leaf Image
              |
              v
          Image Upload
              |
              v
       Image Preprocessing
              |
              v
        Feature Extraction
              |
              v
      Random Forest Classifier
              |
              v
       Disease Classification
              |
              v
       Prediction Result
              |
              v
        Crop Health Advisory
```

### Model Details

- Algorithm: Random Forest Classifier.
- Input: Plant leaf images.
- Image dimensions used during training: 32 × 32 pixels.
- Input feature count: 3072.
- Output: One of seven supported disease categories.
- Model serialization: Pickle / Joblib.

The trained model artifacts are included in the repository, allowing the application to load the model for prediction without requiring retraining.

The original training dataset is intentionally excluded from the GitHub repository.

---

# 💧 Smart Irrigation Management

The smart irrigation module provides irrigation recommendations based on environmental conditions.

Instead of depending entirely on fixed irrigation schedules, the system evaluates available sensor readings using configurable rule-based logic.

### Parameters Considered

- Soil moisture.
- Temperature.
- Relative humidity.

### Irrigation Workflow

```text
       Environmental Readings
                 |
                 v
        Parameter Evaluation
                 |
                 v
       Rule-Based Decision Engine
                 |
                 v
        Condition Classification
                 |
          +------+------+
          |             |
          v             v
      Irrigation     No Immediate
      Recommended    Irrigation
          |             |
          v             v
      Advisory      Status Display
          |
          v
      User Dashboard
```

### Main Capabilities

- Evaluate soil moisture conditions.
- Generate irrigation recommendations.
- Identify potential water stress.
- Consider environmental parameters.
- Provide understandable recommendations to users.

The irrigation decision engine is implemented using rule-based logic, making its recommendations easier to interpret and configure.

---

# 🌡️ Environmental Sensor Monitoring

Environmental monitoring is an important component of the system.

The application supports monitoring of agricultural parameters that influence crop growth.

### Parameters Monitored

| Parameter | Description |
|---|---|
| Temperature | Monitors surrounding environmental temperature. |
| Humidity | Tracks relative humidity levels. |
| Soil Moisture | Helps evaluate soil water availability. |

### Sensor Monitoring Capabilities

- Retrieve environmental readings.
- Support simulated sensor data.
- Maintain sensor history.
- Visualize readings through telemetry charts.
- Support environmental condition monitoring.
- Provide data for irrigation recommendations.

### Sensor Data Workflow

```text
     Sensor / Simulated Readings
                |
                v
        Sensor Monitoring Service
                |
                v
          Data Processing
                |
                v
         Database Storage
                |
                v
        Historical Data Retrieval
                |
                v
         Telemetry Visualization
                |
                v
           User Dashboard
```

The simulator enables the application to demonstrate sensor-related functionality without requiring physical sensor hardware.

---

# 🗣️ Bilingual Voice-Based Advisory

One of the important accessibility features of this project is its **English and Tamil voice-based agricultural advisory module**.

The module integrates Speech-to-Text (STT) and Text-to-Speech (TTS) to allow users to interact with agricultural advisory functionality through voice.

This helps make agricultural information more accessible to users who prefer speaking rather than typing.

### Supported Languages

- English
- Tamil (தமிழ்)

### Speech-to-Text (STT)

Speech-to-Text converts spoken user queries into text.

Users can provide agricultural queries through voice input in the supported languages.

### Text-to-Speech (TTS)

Text-to-Speech converts generated advisory responses into spoken audio.

Users can listen to agricultural recommendations instead of relying entirely on written information.

### Key Capabilities

- Voice-based user interaction.
- English speech input.
- Tamil speech input.
- Speech-to-Text conversion.
- Text-to-Speech conversion.
- Spoken agricultural advisory responses.
- Improved accessibility for farmers.

### Voice Advisory Workflow

```text
          User Voice Input
                 |
                 v
          Language Selection
            /         \
           v           v
       English       Tamil
           \           /
            \         /
                 |
                 v
          Speech-to-Text
                 |
                 v
          Text Conversion
                 |
                 v
        Agricultural Advisory
             Processing
                 |
                 v
          Generate Response
                 |
                 v
          Text-to-Speech
                 |
                 v
          Spoken Response
            /         \
           v           v
        English       Tamil
```

### Benefits

1. Makes agricultural information easier to access.
2. Supports farmers who prefer regional-language communication.
3. Reduces dependence on text-based interaction.
4. Improves accessibility through voice-based communication.
5. Provides agricultural guidance in both English and Tamil.

---

# 🌱 Farm Management

The farm management module allows users to organize and maintain agricultural farm information.

### Features

- Create new farms.
- Manage farm details.
- Maintain plot information.
- Organize agricultural data.
- Access farm-related monitoring information.

Farm management provides a structured way to organize information associated with different agricultural locations.

---

# 🌿 Crop Health Advisory

The crop health advisory module provides agricultural guidance based on available disease prediction and environmental monitoring information.

It connects different application components to support better crop management decisions.

### Advisory Capabilities

- Display disease-related guidance.
- Provide environmental recommendations.
- Identify potential water stress conditions.
- Support combined crop health analysis.
- Provide accessible agricultural information.

The system also includes a bilingual voice interface that allows users to access advisory information in English and Tamil.

---

# 📊 Reports and Analytics

The reports module helps users access and review agricultural monitoring information.

### Features

- Retrieve agricultural records.
- Access available crop analysis information.
- Review environmental monitoring data.
- Generate reports.
- Support historical analysis.

The system maintains relevant records so users can review previously available information.

---

# 📁 Project Structure

```text
SmartAgri/
│
├── backend/
│   │
│   ├── api/
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── farms.py
│   │   ├── history.py
│   │   ├── irrigation.py
│   │   ├── prediction.py
│   │   ├── profile.py
│   │   ├── reports.py
│   │   └── sensor.py
│   │
│   ├── data/
│   │   └── advisories.json
│   │
│   ├── database/
│   │   ├── __init__.py
│   │   └── connection.py
│   │
│   ├── ml/
│   │   └── models/
│   │       ├── classes.pkl
│   │       └── disease_model.pkl
│   │
│   ├── models/
│   │
│   ├── schemas/
│   │
│   ├── services/
│   │
│   ├── classes.pkl
│   ├── random_forest_model.pkl
│   ├── xgboost_model.pkl
│   ├── main.py
│   ├── requirements.txt
│   └── train_model.py
│
├── frontend/
│   │
│   ├── public/
│   │
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.css
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   │
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
│
├── sensor_integration_docs/
│   │
│   └── cloud_server/
│       ├── commands.json
│       ├── read.txt
│       ├── schema.sql
│       └── server.py
│
├── .gitattributes
├── .gitignore
└── README.md
```

---

# ⚙️ Installation and Setup

## Prerequisites

Install the following software:

- Python 3.10 or later.
- Node.js and npm.
- Git.
- Visual Studio Code or another code editor.

## 1. Clone the Repository

```bash
git clone https://github.com/nithyakumaresan231-lang/Smart-Agri.git
```

Navigate into the project directory:

```bash
cd Smart-Agri
```

## 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate the environment on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Install the required dependencies:

```bash
pip install -r requirements.txt
```

## 3. Frontend Setup

Open a separate terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install the frontend dependencies:

```bash
npm install
```

---

# ▶️ Running the Application

The frontend and backend must be started separately.

## Start the Backend

Navigate to the backend directory.

Activate the virtual environment and execute:

```bash
uvicorn main:app --reload
```

The backend will be available at:

```text
http://127.0.0.1:8000
```

## Start the Frontend

Navigate to the frontend directory and execute:

```bash
npm run dev
```

Vite will display the frontend development URL in the terminal.

Open that address in your browser to access the application.

### Important Configuration

Ensure that the backend API address configured in:

```text
frontend/src/services/api.js
```

matches the address where the FastAPI backend is running.

Any additional configuration required by the application should be set according to the backend and frontend configuration files.

---

# 📡 API Documentation

The backend is developed using FastAPI and provides REST API endpoints for different application modules.

FastAPI automatically generates interactive API documentation.

After starting the backend, open:

**Swagger UI**

```text
http://127.0.0.1:8000/docs
```

**ReDoc**

```text
http://127.0.0.1:8000/redoc
```

The API documentation allows developers to explore and test the available endpoints.

### Main API Modules

| API Module | Responsibility |
|---|---|
| Authentication API | Registration and login functionality. |
| Farm API | Farm and plot management. |
| Prediction API | Plant disease prediction. |
| Sensor API | Environmental sensor monitoring. |
| Irrigation API | Irrigation recommendations. |
| History API | Historical analysis records. |
| Reports API | Agricultural report generation. |
| Profile API | User profile management. |

---

# 🗄️ Database

The application uses SQLite for local data persistence.

The database connection and related functionality are organized under:

```text
backend/database/
```

### Database Responsibilities

- User information management.
- Farm and plot information.
- Crop analysis records.
- Sensor monitoring records.
- Historical application data.

The database file is maintained locally and excluded from version control.

---

# 🔐 Security

The application includes authentication-related functionality to support secure access.

Security-related features include:

- JWT-based authentication.
- Password hashing using Bcrypt.
- Protected frontend routes.
- Backend authentication endpoints.
- Separation of application configuration from source code.

Users should configure any required secrets and credentials locally rather than committing them to GitHub.

---

# 🔮 Future Enhancements

The following improvements can further extend the system:

### 1. Advanced IoT Integration
Integrate physical soil moisture, temperature, and humidity sensors for continuous real-time monitoring.

### 2. Automated Irrigation Control
Connect compatible irrigation hardware to support automatic water delivery based on environmental conditions.

### 3. Expanded Disease Detection
Extend the machine learning model to support additional crops and disease categories.

### 4. Weather Forecast Integration
Incorporate weather forecasts and historical weather data into agricultural recommendations.

### 5. Advanced Predictive Analytics
Use historical sensor readings and environmental trends to improve agricultural decision-making.

### 6. Mobile Application
Develop a mobile application for convenient access to agricultural monitoring features.

### 7. Multilingual Expansion
Extend voice-based agricultural advisory support to additional regional languages.

### 8. Cloud Deployment
Deploy the application to a cloud platform for remote access and centralized data management.

---

# 👥 Contributors

Developed as an academic project focused on applying Machine Learning, web development, and smart agriculture technologies to practical agricultural challenges.

---

# 📜 License

This project is developed for academic and educational purposes.

---

# 🌱 Project Goal

To empower smarter agricultural practices by integrating machine learning-based disease detection, environmental monitoring, intelligent irrigation recommendations, and accessible bilingual agricultural advisory into a unified platform. 