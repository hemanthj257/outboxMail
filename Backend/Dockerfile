# Stage 1: Build the TypeScript code into JavaScript
FROM node:18-alpine AS builder
WORKDIR /app

# Copy package files and install all dependencies
COPY package*.json ./
RUN npm install

# Copy the rest of the backend source code
COPY . .

# Run the build script defined in your package.json to compile TypeScript
RUN npm run build

# Stage 2: Create the final, lightweight production image
FROM node:18-alpine
WORKDIR /app

# Copy only the necessary production files from the builder stage
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

# IMPORTANT: Copy your RAG training data so the initializer can find it
# This path must match the one used in your rag.initializer.ts
COPY ./src/RAG/data ./dist/RAG/data

# Expose the ports your backend listens on
EXPOSE 3000
EXPOSE 8080

# The command to start the server from the compiled code
CMD ["node", "dist/index.js"]