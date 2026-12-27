# Printed banners on the lamp posts

Your branch: `area-lamp-banners`, begun already. First read docs/cloud-briefs/README.md and docs/cloud-briefs/CONTINUE.md (on origin/cloud-briefs).

## Where it stands
The art, the cloths on the posts, a survey note and a small test are there (src/banner-art.js, src/lamp-models.js, src/citylights.js). The last commit is unfinished work: hair in the pictures, and changes to src/trees/forest.js and src/trees/shade.js; find out from the diff what they are for (probably trees keeping clear of the banners) and finish or drop them. Not done yet: tests, budgets, pictures near and far, by day and night.

## The job
The banners on the lamp posts along Commonwealth Avenue. They hang there already as plain coloured cloths (banner() and createLampPosts() in src/lamp-models.js, LAMPS.bannerColors and bannerAllowed() in src/citylights.js). The owner: "put stuff on the banners in the sidewalk, make them resemble the real ones". First research (web; notes into docs/cloud-briefs/notes/lamp-banners/research.md): what hangs there now or in the last years, where, sizes, one or two per post, colours, layout of fields, stripes, pictures and words, how designs alternate along the street, also banners of the city or the business district round Kenmore. Then draw three to six designs of our own that look like them at a glance: same colour fields and arrangement, simple graphic shapes, short generic words at most. They need to be crisp from the sidewalk and readable from both sides, never mirrored, and must not shimmer. Put the drawings into one small texture made by our own code or tool with room left over, documented so that the campus map signs can use the same one (function names and free fields in your report); no new draw call if possible (the posts are ONE batch).

Notes: docs/cloud-briefs/notes/lamp-banners/research.md.
