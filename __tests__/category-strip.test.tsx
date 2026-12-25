import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import CategoryStrip from '@/components/CategoryStrip';
import { StoreCategories } from '@/schemas/store-categories';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

const baseCategory: StoreCategories = {
  id: 'category-1',
  name: 'Groceries',
  description: 'Everyday essentials',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  isDeleted: 'false',
  photo: null,
};

describe('CategoryStrip', () => {
  it('renders categories without a photo instead of throwing', async () => {
    const { getByText } = await render(
      <CategoryStrip
        categories={[baseCategory]}
        onCategoryPress={jest.fn()}
      />,
    );

    expect(getByText('Groceries')).toBeTruthy();
  });

  it('calls onCategoryPress with the selected category', async () => {
    const onCategoryPress = jest.fn();
    const { getByText } = await render(
      <CategoryStrip
        categories={[baseCategory]}
        onCategoryPress={onCategoryPress}
      />,
    );

    await fireEvent.press(getByText('Groceries'));
    expect(onCategoryPress).toHaveBeenCalledWith(baseCategory, 0);
  });
});
