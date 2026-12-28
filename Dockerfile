FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir /data && chown node:node /data
COPY *.js *.webp *.png style.css icon.svg roads.json ./
COPY media/ ./media/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3200 DB=/data/sorento.sqlite
USER node
EXPOSE 3200
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.js"]
