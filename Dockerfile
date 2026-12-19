# The whole shop in one box, for Render (see render.yaml): the website and the API answer at one address.
# A server of your own does not use this: see deploy/README.md.

# 1. Website
FROM node:22-bookworm-slim AS website
WORKDIR /src
ENV NG_CLI_ANALYTICS=false
COPY Frontend/clothing-brand-admin/package.json Frontend/clothing-brand-admin/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY Frontend/clothing-brand-admin/ ./
RUN npx ng build --configuration production --output-path /out

# 2. API (the demo mode's database script is built in from Database/)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
COPY Backend/ClothingBrand.API/ClothingBrand.API.csproj Backend/ClothingBrand.API/
RUN dotnet restore Backend/ClothingBrand.API/ClothingBrand.API.csproj
COPY Database/ Database/
COPY Backend/ClothingBrand.API/ Backend/ClothingBrand.API/
RUN dotnet publish Backend/ClothingBrand.API/ClothingBrand.API.csproj -c Release --no-restore -o /out -nologo

# 3. What runs
FROM mcr.microsoft.com/dotnet/aspnet:10.0
# pg_dump for the Super Admin's "download backup", new enough for any hosted PostgreSQL.
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-common ca-certificates \
 && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
 && apt-get install -y --no-install-recommends postgresql-client-18 \
 && apt-get purge -y --auto-remove postgresql-common \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=api /out ./
COPY --from=website /out/browser ./wwwroot/
COPY Database/FRESH_DATABASE_SETUP.sql Database/20*.sql ./db/
RUN mkdir -p wwwroot/uploads Logs && chown -R $APP_UID wwwroot/uploads Logs
USER $APP_UID
ENV ASPNETCORE_HTTP_PORTS=10000 \
    Database__ScriptsPath=/app/db
EXPOSE 10000
ENTRYPOINT ["dotnet", "ClothingBrand.API.dll"]
