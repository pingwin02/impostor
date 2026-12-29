FROM node:alpine

WORKDIR /app

COPY package.json package-lock.json* ./

ENV NODE_ENV=production NODE_NO_WARNINGS=1

RUN npm install --omit=dev

COPY --chown=1000:1000 . .

RUN mkdir -p /app/data && chown -R 1000:1000 /app/data

USER 1000:1000

EXPOSE 3000

ENTRYPOINT ["npm", "start"]
