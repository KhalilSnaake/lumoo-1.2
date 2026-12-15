import { setAdminApi } from './lib/adminRegistry';
import { apiDeleteOrder, apiGetAllOrders, apiUpdateOrder, apiUpdateOrderStatus } from './services/api';
import { apiDeleteUser, apiGetAllUsers, apiUpdateUser } from './services/auth';
import {
  apiCreateAd, apiCreateCategory, apiCreateProduct, apiDeleteAd, apiDeleteCategory, apiDeleteProduct,
  apiGetAdminAds, apiGetAdminProducts, apiUpdateAd, apiUpdateCategory, apiUpdateProduct,
} from './services/catalog';
import { apiCreateCourier, apiCreateUserAsAdmin, apiUpdateCourier } from './services/couriers';

const makeAdminApi = () => ({
  getOrders: apiGetAllOrders,
  updateOrderStatus: apiUpdateOrderStatus,
  updateOrder: apiUpdateOrder,
  deleteOrder: apiDeleteOrder,
  getUsers: apiGetAllUsers,
  updateUser: apiUpdateUser,
  deleteUser: apiDeleteUser,
  createUser: apiCreateUserAsAdmin,
  createCourier: apiCreateCourier,
  updateCourier: apiUpdateCourier,
  getProducts: apiGetAdminProducts,
  createProduct: apiCreateProduct,
  updateProduct: apiUpdateProduct,
  deleteProduct: apiDeleteProduct,
  createCategory: apiCreateCategory,
  updateCategory: apiUpdateCategory,
  deleteCategory: apiDeleteCategory,
  getAds: apiGetAdminAds,
  createAd: apiCreateAd,
  updateAd: apiUpdateAd,
  deleteAd: apiDeleteAd,
});

export type AdminApi = ReturnType<typeof makeAdminApi>;

/** À appeler au démarrage de la console d'administration, et nulle part ailleurs. */
export function enableAdminApi(): void {
  setAdminApi(makeAdminApi());
}
