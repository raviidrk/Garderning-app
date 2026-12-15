import { Category } from './category.model';

describe('Category', () => {
  it('should create a valid Category object', () => {
    const category: Category = {
      id: 'CAT000001',
      name: 'Vegetables',
      description: 'Vegetable',
      isActive: true,
      createdAt: ''
    };
    expect(category).toBeTruthy();
  });
});
