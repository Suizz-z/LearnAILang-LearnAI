# 第一阶段：构建项目（关键：添加 AS builder 定义阶段别名）
FROM node:22-alpine AS builder

# 设置工作目录
WORKDIR /app

# 配置国内npm源（解决国内依赖安装慢的问题，可选但推荐）
RUN npm config set registry https://registry.npmmirror.com/

# 复制 package.json 和 package-lock.json（利用Docker层缓存，仅依赖变化时才重新安装）
COPY package*.json ./

# 安装依赖（若使用yarn，可替换为 RUN yarn install）
RUN npm install

# 复制项目文件
COPY . .

# 构建项目（确保package.json中的build脚本正确，如vite build / vue-cli-service build）
RUN npm run build

# 第二阶段：部署静态文件
FROM nginx:alpine

# 从builder阶段复制构建好的dist文件到Nginx静态目录
COPY --from=builder /app/dist /usr/share/nginx/html

# 复制自定义Nginx配置文件（解决Vue history路由刷新404问题，可选但推荐）
# 需在项目根目录创建nginx.conf文件，取消下面的注释
# COPY nginx.conf /etc/nginx/conf.d/default.conf

# 暴露端口
EXPOSE 80

# 启动Nginx（nginx:alpine镜像其实默认会执行此命令，可保留也可删除）
CMD ["nginx", "-g", "daemon off;"]