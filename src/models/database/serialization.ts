import { ToObjectOptions, Types } from 'mongoose';

interface ISerializedDocument {
  _id?: Types.ObjectId;
  id?: Types.ObjectId | string;
}

export const toJSONOptions: ToObjectOptions = {
  virtuals: true,
  versionKey: false,
  transform(_doc: unknown, result: ISerializedDocument) {
    delete result._id;
  },
};

export const toObjectOptions: ToObjectOptions = {
  virtuals: true,
  versionKey: false,
  transform(_doc: unknown, result: ISerializedDocument) {
    result.id = result._id;
    delete result._id;
  },
};
