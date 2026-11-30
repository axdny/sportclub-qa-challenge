import { describe, expect, it } from 'vitest';
import { flexMonthlyCharge, formatARS, priceFor, unitFor } from '../../src/plans/pricing';
import { planById } from '../../src/plans/catalog';

const plus = planById('plus');
const flex = planById('flex');
const total = planById('total');

describe('formatARS', () => {
  it.each([
    [90_000, '$ 90.000'],
    [1_080_000, '$ 1.080.000'],
    [6_000, '$ 6.000'],
    [0, '$ 0'],
    [999.6, '$ 1.000'],
  ])('formatea %d como "%s"', (amount, expected) => {
    expect(formatARS(amount)).toBe(expected);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rechaza montos inválidos (%s)', (amount) => {
    expect(() => formatARS(amount)).toThrow(RangeError);
  });
});

describe('priceFor', () => {
  it('en mensual devuelve el precio mensual', () => {
    expect(priceFor(plus, 'mensual')).toBe(90_000);
  });

  it('en anual devuelve 12 x mensual (comportamiento observado, sin descuento)', () => {
    expect(priceFor(plus, 'anual')).toBe(1_080_000);
    expect(priceFor(flex, 'anual')).toBe(684_000);
    expect(priceFor(total, 'anual')).toBe(1_260_000);
  });

  it('rechaza un plan con precio no positivo', () => {
    expect(() => priceFor({ ...plus, monthlyPrice: 0 }, 'mensual')).toThrow(RangeError);
  });
});

describe('unitFor', () => {
  it('mapea el período a la unidad que se muestra', () => {
    expect(unitFor('mensual')).toBe('/mes');
    expect(unitFor('anual')).toBe('/año');
  });
});

describe('flexMonthlyCharge (regla de tope del Plan Flex)', () => {
  it('sin accesos adicionales paga solo la base', () => {
    expect(flexMonthlyCharge(flex, total, { accesses: {} }, 'mensual')).toEqual({
      base: 57_000,
      usage: 0,
      total: 57_000,
      capped: false,
    });
  });

  it('los accesos a sedes Flex no tienen costo adicional', () => {
    const charge = flexMonthlyCharge(flex, total, { accesses: { flex: 20 } }, 'mensual');
    expect(charge.usage).toBe(0);
  });

  it('suma $6.000 por acceso Plus y $8.000 por acceso Total', () => {
    const charge = flexMonthlyCharge(flex, total, { accesses: { plus: 2, total: 1 } }, 'mensual');
    expect(charge).toEqual({ base: 57_000, usage: 20_000, total: 77_000, capped: false });
  });

  it('justo en el tope (base + usos = Plan Total) no se marca como bonificado', () => {
    // 48.000 de usos = 8 accesos Plus
    const charge = flexMonthlyCharge(flex, total, { accesses: { plus: 8 } }, 'mensual');
    expect(charge).toEqual({ base: 57_000, usage: 48_000, total: 105_000, capped: false });
  });

  it('por encima del tope nunca supera el precio del Plan Total mensual', () => {
    const charge = flexMonthlyCharge(flex, total, { accesses: { plus: 5, total: 10 } }, 'mensual');
    expect(charge.total).toBe(total.monthlyPrice);
    expect(charge.capped).toBe(true);
  });

  it('en anual la base ya está paga y solo se cobran usos con el mismo tope (supuesto)', () => {
    const charge = flexMonthlyCharge(flex, total, { accesses: { total: 100 } }, 'anual');
    expect(charge).toEqual({ base: 0, usage: 48_000, total: 48_000, capped: true });
  });

  it.each([-1, 1.5])('rechaza cantidades de accesos inválidas (%s)', (count) => {
    expect(() => flexMonthlyCharge(flex, total, { accesses: { plus: count } }, 'mensual')).toThrow(
      RangeError,
    );
  });

  it('falla si se usa con un plan que no es Flex', () => {
    expect(() => flexMonthlyCharge(plus, total, { accesses: {} }, 'mensual')).toThrow();
  });
});
