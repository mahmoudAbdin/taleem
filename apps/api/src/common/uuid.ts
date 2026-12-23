import { NotFoundException, Param } from '@nestjs/common';
import { z } from 'zod';

/** An id from the address. Anything that can't be one is simply not found. */
export const Id = (name = 'id') =>
  Param(name, {
    transform(value: string) {
      if (!z.uuid().safeParse(value).success) throw new NotFoundException();
      return value;
    },
  });
