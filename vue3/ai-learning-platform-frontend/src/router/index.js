import { createRouter, createWebHashHistory } from "vue-router";
import home from "@/pages/HomePage.vue";
import study from "@/pages/StudyCreatePage.vue";
import lookPath from "@/pages/LookPathPage.vue";
import NodeDetails from "@/components/NodeDetails.vue";
import LookMain from "@/components/LookMain.vue";
import Notes from "@/pages/NotesPage.vue";
import ProblemPage from "@/pages/ProblemPage.vue";
import ProblemHistoryPage from "@/pages/ProblemHistoryPage.vue";
import tutor from "@/pages/AITutorPage.vue";
import { ElMessage } from "element-plus";

const routes = [
  {
    path: "/",
    redirect: "/home",
  },
  {
    path: "/home",
    component: home,
  },
  {
    path: "/study",
    component: study,
    meta: { requiresAuth: true },
  },
  {
    path: "/lookPath",
    component: lookPath,
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        component: LookMain,
      },
      {
        path: "nodeDetails",
        component: NodeDetails,
        meta: { hideHeader: true },
      },
    ],
  },
  {
    path: "/Notes",
    component: Notes,
    meta: { requiresAuth: true },
  },
  {
    path: "/problem",
    component: ProblemPage,
    meta: { requiresAuth: true },
  },
  {
    path: "/problemHistory",
    component: ProblemHistoryPage,
    meta: { requiresAuth: true },
  },
  {
    path: "/tutor",
    component: tutor,
    meta: { requiresAuth: true },
  },
];

const router = createRouter({
  routes,
  history: createWebHashHistory(),
});

router.beforeEach((to) => {
  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth);
  if (!requiresAuth) return true;

  const isLogin = localStorage.getItem("isLogin") === "true";
  const userId = localStorage.getItem("user");
  if (isLogin && userId) return true;

  try {
    sessionStorage.setItem(
      "redirectAfterLogin",
      JSON.stringify({ path: to.fullPath || "/", ts: Date.now() })
    );
  } catch (e) {}
  ElMessage.warning("请先登录");
  return { path: "/home" };
});

export default router;
