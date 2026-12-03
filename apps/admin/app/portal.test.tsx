import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Portal } from './portal';

describe('admin sample portal', () => {
  it('previews sign-in using a read-only masked phone on the admin origin', () => {
    const html = renderToStaticMarkup(<Portal screen="" />);
    expect(html).toContain('+91  98xxx xx000');
    expect(html).toContain('readOnly');
    expect(html).toContain('href="/signin/otp"');
    expect(html).not.toContain('type="password"');
  });

  it('renders the signed-in desktop chrome and synthetic dashboard', () => {
    const html = renderToStaticMarkup(<Portal screen="dashboard" />);
    expect(html).toContain('aria-label="Admin portal"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('jyotish-engine 0.4.2');
    expect(html).not.toContain('Design review');
  });

  it('shows the complete frozen inspector explanation', () => {
    const html = renderToStaticMarkup(<Portal screen="inspector" />);
    expect(html.match(/<li class="list-row">/g)).toHaveLength(8);
    expect(html).toContain('Naidhana');
    expect(html).toContain('Sat 5 Dec is the best day.');
  });
});
