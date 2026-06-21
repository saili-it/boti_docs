# Boti Frontend Dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY frontend/package*.json ./frontend/

# Install dependencies
RUN npm install

# Copy source
COPY frontend ./

# Build
RUN npm run build

# Expose port
EXPOSE 3001

# Start dev server
CMD ["npm", "run", "dev"]
