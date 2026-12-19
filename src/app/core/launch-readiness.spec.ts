import {describe, expect, it} from 'vitest';
import {buildOrderItemNotes} from './catalogue-variations';
import {sanitizeExternalHttpsUrl} from './customer-api.service';
import {SelectedOrderItem} from './models';
import {
  DEFAULT_DELIVERY_FEE,
  DEFAULT_NO_SHOW_FEE,
  DEFAULT_PICKUP_FEE,
} from './vokko-store';

describe('Launch-readiness safeguards', () => {
  it('never hardcodes non-zero pickup, delivery, or no-show fees', () => {
    expect(DEFAULT_PICKUP_FEE).toBe(0);
    expect(DEFAULT_DELIVERY_FEE).toBe(0);
    expect(DEFAULT_NO_SHOW_FEE).toBe(0);
  });

  it('allows only https:// URLs for external Kora Pay checkout and tracking redirects', () => {
    expect(sanitizeExternalHttpsUrl('https://checkout.korapay.com/pay/ref-123')).toBe(
      'https://checkout.korapay.com/pay/ref-123',
    );
    expect(sanitizeExternalHttpsUrl('http://insecure.example.com/pay')).toBeNull();
    expect(sanitizeExternalHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalHttpsUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalHttpsUrl('not-a-url')).toBeNull();
    expect(sanitizeExternalHttpsUrl(null)).toBeNull();
  });

  it('serializes laundry gender section and service option label into item notes without changing API schema', () => {
    const item: SelectedOrderItem = {
      serviceId: 'svc-1',
      productId: 'prod-shirt',
      categoryId: 'laundry',
      productName: 'Shirt',
      quantity: 3,
      variationQuantities: {white: 2, blue: 1},
      genderGroup: 'men',
      serviceGroupLabel: 'Wash & Iron',
    };
    const notes = buildOrderItemNotes(item, {
      id: 'colour',
      label: 'Colour',
      source: 'catalogue',
      options: [
        {id: 'white', label: 'White'},
        {id: 'blue', label: 'Blue'},
      ],
    });
    expect(notes).toContain('Service: Wash & Iron');
    expect(notes).toContain('Section: Men');
    expect(notes).toContain('Colour: White × 2, Blue × 1');
  });

  it('labels Bedding & Duvet Cleaning items as Shared section', () => {
    const item: SelectedOrderItem = {
      serviceId: 'svc-2',
      productId: 'prod-duvet',
      categoryId: 'laundry',
      productName: 'King Duvet',
      quantity: 1,
      variationQuantities: {},
      genderGroup: 'shared',
      serviceGroupLabel: 'Bedding & Duvet Cleaning',
    };
    const notes = buildOrderItemNotes(item);
    expect(notes).toContain('Service: Bedding & Duvet Cleaning');
    expect(notes).toContain('Section: Shared');
  });
});
