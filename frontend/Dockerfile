# Stage 1: Build the React application
FROM node:18-alpine AS build
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy the rest of the frontend source code
COPY . .

# Build the static files into the /dist folder
RUN npm run build

# Stage 2: Serve the static files with Nginx
FROM nginx:stable-alpine

# Copy the built static files from the build stage into Nginx's web root
COPY --from=build /app/dist /usr/share/nginx/html

# Copy a custom Nginx configuration file to handle API proxying
# We will create this file next.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose the default web port
EXPOSE 80

# Start the Nginx server
CMD ["nginx", "-g", "daemon off;"]