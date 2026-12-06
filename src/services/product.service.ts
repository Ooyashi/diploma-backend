import { IPart } from '@interfaces';
import { partRepository } from '@repositories';

const getParts = async () => {
  const parts = await partRepository.getParts().populate('partForCar').exec();

  return parts.map((part) => part.toObject<IPart>());
};

const vinCodeSearch = (vinCode: string) =>
  partRepository.vinCodeSearch(vinCode).exec();

const createPart = (part: IPart) => partRepository.createPart(part);

const getListOfProducts = async (cart: Record<string, number>) => {
  const parts = await getParts();

  if (!cart) {
    throw new Error();
  }

  const products: IPart[] = [];

  for (const part of parts) {
    const id = part.id.toString();
    if (Object.prototype.hasOwnProperty.call(cart, id)) {
      products.push({ ...part, partQuantity: cart[id] });
    }
  }

  return products;
};

export default {
  getParts,
  getListOfProducts,
  createPart,

  vinCodeSearch,
};
