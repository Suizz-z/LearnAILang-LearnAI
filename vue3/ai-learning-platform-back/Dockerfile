# 1. 选择基础镜像：使用Node.js的LTS版本（alpine版体积更小，约50MB，官方版约1GB）
FROM node:22-alpine

# 2. 设置容器内的工作目录（后续命令均在此目录执行）
WORKDIR /app

# 3. 复制package.json和package-lock.json（先复制依赖文件，利用Docker层缓存优化）
# 好处：仅当依赖文件修改时，才会重新执行npm install，否则复用缓存层
COPY package*.json ./

# 4. 安装项目依赖（生产环境可加--production参数，只装生产依赖）
RUN npm install

# 5. 复制项目所有源代码到工作目录
COPY . .

# 6. 声明容器暴露的端口（仅为标识，实际映射需靠docker run -p）
EXPOSE 8081

# 7. 容器启动时执行的命令（启动Node.js服务）
CMD ["node", "app.js"]