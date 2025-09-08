# 🚀 Railway Deployment Guide

This guide will help you deploy your Order Processing System to Railway with proper configuration.

## 📋 Prerequisites

1. **Railway Account**: Sign up at [railway.app](https://railway.app)
2. **GitHub Repository**: Your code should be in a GitHub repository
3. **Environment Variables**: Prepared from the `env-template.txt` file

## 🏗️ Architecture

Your app will be deployed as **two separate Railway services**:

- **Frontend Service**: Next.js application
- **Backend Service**: Python Flask API

## 🚀 Step-by-Step Deployment

### 1. Create Railway Project

1. Go to [railway.app](https://railway.app) and create a new project
2. Connect your GitHub repository
3. Railway will detect both services automatically

### 2. Configure Frontend Service

#### Service Settings:
- **Name**: `order-processing-frontend`
- **Build Command**: `npm run build`
- **Start Command**: `npm run start`
- **Port**: `3000` (Railway will set this automatically)

#### Environment Variables:
```env
NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1
NEXTAUTH_SECRET=<generate-32-char-secret>
ADMIN_EMAIL=orders@yeswefulfill.com
ADMIN_PASSWORD_HASH=$2b$10$yV/BmIxSCaSJ7fsfVAO6sOiNPqEe6tK3dr.oC3.htGA.Rzek2.7CC
NEXT_PUBLIC_API_URL=https://<your-backend-service>.railway.app
CORS_ORIGIN=https://<your-frontend-service>.railway.app
RATE_LIMIT_GENERAL_REQUESTS=100
RATE_LIMIT_AUTH_ATTEMPTS=5
RATE_LIMIT_UPLOAD_ATTEMPTS=10
MAX_FILE_SIZE_MB=50
ALLOWED_FILE_TYPES=text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
```

### 3. Configure Backend Service

#### Service Settings:
- **Name**: `order-processing-backend`
- **Root Directory**: `server/python`
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: `python src/main.py`
- **Port**: Railway will set `$PORT` automatically

#### Environment Variables:
```env
PYTHON_ENV=production
FLASK_ENV=production
CORS_ORIGIN=https://<your-frontend-service>.railway.app
```

### 4. Generate Required Secrets

#### Generate NEXTAUTH_SECRET:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

#### Generate Admin Password Hash (optional):
```bash
node -e "console.log(require('bcryptjs').hashSync('YourNewPassword123!', 10))"
```

### 5. Update Service URLs

After deployment, you'll get Railway URLs like:
- Frontend: `https://order-processing-frontend-production-xxxx.up.railway.app`
- Backend: `https://order-processing-backend-production-xxxx.up.railway.app`

Update these environment variables:
- `NEXT_PUBLIC_API_URL` in frontend service
- `CORS_ORIGIN` in both services
- `NEXTAUTH_URL` will be set automatically by Railway

## 🔧 Advanced Configuration

### Custom Domains (Optional)

1. Go to your service settings in Railway
2. Click on "Domains" 
3. Add your custom domain
4. Update DNS records as instructed
5. Update environment variables with your custom domains

### Database Integration (Future)

For production, consider adding:
- **PostgreSQL**: For user management and order storage
- **Redis**: For session storage and rate limiting

Add these services in Railway and update environment variables:
```env
DATABASE_URL=<postgresql-connection-string>
REDIS_URL=<redis-connection-string>
```

### File Storage (Important)

⚠️ **Note**: Railway uses ephemeral file systems. Your `storage/` directory will be reset on each deployment.

For production, consider:
1. **Railway Volumes** (for persistent storage)
2. **Cloud Storage** (AWS S3, Google Cloud Storage)
3. **Database storage** for smaller files

## 🔍 Monitoring & Debugging

### Health Checks

Both services have health check endpoints:
- Frontend: `https://your-frontend.railway.app/`
- Backend: `https://your-backend.railway.app/api/health`

### Logs

Access logs in Railway dashboard:
1. Go to your project
2. Select the service
3. Click on "Logs" tab

### Common Issues

1. **CORS Errors**: Ensure `CORS_ORIGIN` matches your frontend URL
2. **Auth Errors**: Verify `NEXTAUTH_SECRET` is set and valid
3. **API Connection**: Check `NEXT_PUBLIC_API_URL` points to backend service
4. **File Upload Issues**: Verify file size limits and allowed types

## 🔐 Security Checklist

- [ ] Generated strong `NEXTAUTH_SECRET` (32+ characters)
- [ ] Updated admin credentials from defaults
- [ ] Configured proper CORS origins
- [ ] Set appropriate rate limits
- [ ] Enabled HTTPS (automatic with Railway)
- [ ] Reviewed file upload restrictions

## 📝 Environment Variables Summary

### Frontend Service Required:
- `NEXTAUTH_SECRET`
- `NEXT_PUBLIC_API_URL`
- `CORS_ORIGIN`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD_HASH`

### Backend Service Required:
- `PYTHON_ENV=production`
- `FLASK_ENV=production`
- `CORS_ORIGIN`

### Optional (Both Services):
- Rate limiting variables
- File upload restrictions
- Redis URL for production scaling

## 🚀 Deployment Commands

After configuration, Railway will automatically deploy when you push to your GitHub repository.

To manually trigger deployment:
1. Go to Railway dashboard
2. Select your service
3. Click "Deploy"

## 🔄 Updates & Maintenance

1. **Code Updates**: Push to GitHub - Railway auto-deploys
2. **Environment Variables**: Update in Railway dashboard
3. **Service Scaling**: Configure in Railway service settings
4. **Monitoring**: Use Railway's built-in metrics

## 🆘 Support

If you encounter issues:
1. Check Railway logs
2. Verify environment variables
3. Test health check endpoints
4. Review CORS and authentication settings

---

**Happy Deploying! 🎉**
