UPDATE products SET images = REPLACE(images, '/img/products/hat-brooklyn.jpg', '/img/products/hat-brooklyn-2.jpg') WHERE key = 'brooklynhat';
UPDATE products SET images = REPLACE(images, '/img/products/hat-island.jpg', '/img/products/hat-island-2.jpg') WHERE key = 'islandhat';
