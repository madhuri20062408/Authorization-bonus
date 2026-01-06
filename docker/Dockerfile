FROM node:18-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm install

COPY . .

# Ensure entrypoint is executable
RUN chmod +x ./docker/entrypoint.sh

CMD ["sh", "./docker/entrypoint.sh"]
