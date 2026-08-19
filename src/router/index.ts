import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { getToken } from '@/utils/token'

const LoginPage = () => import('@/views/login/LoginPage.vue')
const RegisterPage = () => import('@/views/register/RegisterPage.vue')
const StationListPage = () => import('@/views/stations/StationListPage.vue')

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginPage,
      meta: { public: true, title: 'Login' },
    },
    {
      path: '/register',
      name: 'register',
      component: RegisterPage,
      meta: { public: true, title: 'Register' },
    },
    { path: '/forgot', redirect: { name: 'login', query: { panel: 'forgot' } } },
    {
      path: '/stations',
      name: 'stations',
      component: StationListPage,
      meta: { requiresAuth: true, title: 'Stations' },
    },
    { path: '/', redirect: '/stations' },
    { path: '/:pathMatch(.*)*', redirect: '/stations' },
  ],
})

router.beforeEach(async (to, _from, next) => {
  const token = getToken()
  const auth = useAuthStore()

  if (to.meta.requiresAuth) {
    if (!token) {
      next({ name: 'login', query: { redirect: to.fullPath } })
      return
    }
    const ok = await auth.restoreSession()
    if (!ok) {
      next({ name: 'login', query: { redirect: to.fullPath } })
      return
    }
    next()
    return
  }

  if ((to.name === 'login' || to.name === 'register') && token) {
    if (!auth.userInfo) {
      await auth.restoreSession()
    }
    next(typeof to.query.redirect === 'string' ? to.query.redirect : '/stations')
    return
  }

  next()
})
