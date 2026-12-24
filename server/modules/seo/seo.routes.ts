import { Router } from 'express';
import { env } from '../../core/env';
import { asyncHandler } from '../../core/middleware/validate';
import { BlogPostModel } from '../cms/cms.model';
import { CompanyModel } from '../companies/company.model';
import { JobModel } from '../jobs/job.model';

export const seoRouter = Router();

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

seoRouter.get(
  '/sitemap.xml',
  asyncHandler(async (req, res) => {
    const baseUrl = (
      env.APP_URL ||
      `${req.protocol}://${req.get('host') || 'jobznext.com'}`
    ).replace(/\/$/, '');
    const nowIso = new Date().toISOString();

    const [jobs, companies, blogs] = await Promise.all([
      JobModel.find({
        status: 'active',
        $or: [
          { expiresAt: { $exists: false } },
          { expiresAt: '' },
          { expiresAt: null },
          { expiresAt: { $gt: nowIso } },
        ],
      })
        .select('id slug postedAt')
        .limit(500)
        .lean(),
      CompanyModel.find({ verificationStatus: 'approved' }).select('id').limit(200).lean(),
      BlogPostModel.find({ published: true }).select('id slug publishedAt').limit(100).lean(),
    ]);

    const staticPaths = [
      '/',
      '/jobs',
      '/it-jobs',
      '/non-it-jobs',
      '/fresher-jobs',
      '/work-from-home-jobs',
      '/walk-ins',
      '/govt-jobs',
      '/overseas',
      '/companies',
      '/prepare',
      '/blog',
      '/for-employers',
      '/pricing',
      '/contact',
      '/jobs-in-hyderabad',
      '/software-jobs-in-vijayawada',
      '/government-jobs-telangana',
      '/electrician-jobs-in-guntur',
      '/10th-pass-jobs-in-andhra-pradesh',
    ];

    const urls: string[] = [
      ...staticPaths.map(
        (p) => `<url><loc>${escapeXml(baseUrl + p)}</loc><changefreq>daily</changefreq></url>`
      ),
      ...jobs.map((j) => {
        const rec = j as Record<string, unknown>;
        const pathSeg = rec.slug || rec.id;
        return `<url><loc>${escapeXml(`${baseUrl}/jobs/${pathSeg}`)}</loc>${
          rec.postedAt ? `<lastmod>${escapeXml(String(rec.postedAt).slice(0, 10))}</lastmod>` : ''
        }<changefreq>weekly</changefreq></url>`;
      }),
      ...companies.map((c) => {
        const rec = c as Record<string, unknown>;
        return `<url><loc>${escapeXml(`${baseUrl}/companies/${rec.id}`)}</loc><changefreq>weekly</changefreq></url>`;
      }),
      ...blogs.map((b) => {
        const rec = b as Record<string, unknown>;
        return `<url><loc>${escapeXml(`${baseUrl}/blog?post=${rec.slug || rec.id}`)}</loc><changefreq>monthly</changefreq></url>`;
      }),
    ];

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
    );
  })
);

