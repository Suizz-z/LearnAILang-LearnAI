<template>
    <el-main class="home-main">
        <div class="home-content">
            <el-card class="hero-card main-card" shadow="hover">
            <template #header>
                <h1 class="hero-title">AI驱动的<br />编程学习平台</h1>
            </template>
            <div class="hero-content">
                <p class="hero-desc">
                个性化学习路径、智能AI导师、实时代码分析，<br />
                助你高效掌握编程技能，开启技术之旅。
                </p>
            </div>
            </el-card>

            <div class="hero-media">
                <!-- 主图（可替换为实际路径） -->
                <img 
                src="/image1.png" 
                alt="AI学习路径" 
                class="hero-img"
                />
                <!-- 智能推荐标签 -->
                <div class="badge badge-recommend" title="AI智能推荐 个性化学习路径">
                AI智能推荐<br />个性化学习路径
                </div>
                <!-- 知识点标签 -->
                <div class="badge badge-knowledge" title="10,000+编程知识点">
                10,000+<br />编程知识点
                </div>
            </div>
        </div>
    </el-main>
</template>
<script setup>

</script>

<style scoped>
.home-main {
  width: 100%;
  background-color: #2196f3;
  color: #fff;
  padding: 60px 20px;
  height: 93vh;
  box-sizing: border-box;
}
.home-content {
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 40px;
  width: 100%;
  max-height: 100vh;
}
.hero-card {
  flex: 1 1 400px;
  background-color: rgba(255, 255, 255, 0.1);
  border: none;
  backdrop-filter: blur(8px);
  color: white;
  padding: 24px;
}
.hero-card .el-card__header {
  border-bottom: none;
  padding: 0 0 16px 0;
}
.hero-title {
  font-size: 36px;
  font-weight: 700;
  line-height: 1.4;
  margin: 0;
}

.hero-desc {
  font-size: 16px;
  line-height: 1.6;
  margin: 0 0 24px 0;
}
.main-card {
  margin-top: 40px;
}
/* 右侧媒体区（图 + 标签） */
.hero-media {
  flex: 1 1 400px;
  position: relative;
  display: flex;
  justify-content: center;
  max-width: 100%;
}

.hero-img {
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 80vh;
  object-fit: contain;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0,0,0,0.2);
}

.hero-img {
  max-height: 720px;
  width: auto; 
  object-fit: contain; /* 保持比例，避免拉伸变形 */
}


/* 悬浮标签样式 */
.badge {
  position: absolute;
  background-color: #fff;
  color: #333;
  padding: 10px 16px;
  border-radius: 6px;
  font-size: 14px;
  line-height: 1.4;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
  pointer-events: auto;
  transition: transform 0.2s ease;
}

.badge:hover {
  transform: scale(1.05);
}

/* 智能推荐标签位置 */
.badge-recommend {
  top: -15px;
  left: 20px;
}

/* 知识点标签位置 */
.badge-knowledge {
  bottom: -15px;
  right: 20px;
}

/* 响应式适配 */
@media (max-width: 992px) {
  .hero-inner {
    flex-direction: column;
    text-align: center;
  }
  
  .hero-media {
    max-width: 500px;
    order: 2;
  }

  .hero-card {
    order: 1; 
  }
  
  .badge {
    position: static;
    margin: 10px;
  }
}
</style>