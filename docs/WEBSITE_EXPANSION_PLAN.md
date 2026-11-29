# Personal Website Expansion — Implementation Record

## Scope (locked)
- Preserve existing Apple-inspired visual language, typography, spacing, palette, navigation, responsive behaviour and motion.
- Add About, Writing (archive + article pages), Projects (archive + project pages), and retain Contact.
- Exclude Ideas/Notes.
- Use Sanity CMS for routine publishing; public website should update from published CMS content without code deployment.
- Keep polished empty states for Writing and Projects until content is published.

## Repository baseline
- Repository: codecraf8-atr/anshumantripathi-website
- Baseline branch: main
- Development branch: feature/personal-site-expansion
- Baseline inspected: root index.html, standalone HTML/CSS/JS site.
- Production branch has not been modified during this work.

## Proposed architecture
- Frontend: existing standalone site initially; assess migration needs before choosing a framework.
- CMS: Sanity (Free tier), with schemas for articles, projects and editable About content.
- Hosting: existing Vercel project and custom domain.
- CMS credentials/configuration must not be committed. Use environment variables and documented setup.

## QA and release gates
1. Preserve baseline/rollback point and verify branch.
2. Inspect all existing controls and responsive behaviour.
3. Build new pages and navigation in the existing visual system.
4. Implement CMS schemas, queries, preview and publishing workflow.
5. Verify article/project content, SEO metadata, structured data and sitemap generation.
6. Test desktop/mobile, routes, links, interaction and empty states.
7. Verify Vercel preview build and production-like behaviour.
8. Merge/release only after QA; verify production and rollback readiness.
9. Submit sitemap to Search Console after release audit.

## Current status
- Development branch created.
- Initial source inspection confirms standalone HTML baseline.
- Initial static page implementation committed on feature branch: About (`about.html`), Writing archive (`writing/index.html`), Projects archive (`projects/index.html`), and homepage navigation/cards integration.
- Writing archive is an intentional empty state pending CMS integration and initial article content.
- Projects currently lists illustrative project summaries and status labels; details require review and refinement before public release.
- QA, CMS connection and production deployment are not yet completed.
- Sanity project setup (project ID, dataset and access) will be required to connect live CMS publishing; no secrets are stored in this repository.

## Decision log
- Ideas/Notes module excluded by user.
- GitHub is source of truth; Vercel hosts production; Sanity manages content.
- No production deployment until implementation and QA gates pass.
