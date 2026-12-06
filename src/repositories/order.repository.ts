import { IOrder } from '@interfaces';
import { orderModel } from '@models';

const getById = (id: string) => orderModel.findById(id);

const getOrders = () => orderModel.find();

const createOrder = (order: IOrder) => orderModel.create(order);

export default { getById, getOrders, createOrder };
