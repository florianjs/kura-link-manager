
// Helper for browser API
const browserAPI =
  typeof browser !== 'undefined'
    ? browser
    : typeof chrome !== 'undefined'
    ? (chrome as unknown as typeof browser)
    : null;

export async function seedBrowserBookmarks(): Promise<void> {
  if (!browserAPI || !browserAPI.bookmarks) {
    console.error('Bookmarks API not available');
    alert('Bookmarks API not available — make sure the bookmarks permission is granted.');
    return;
  }

  console.log('Seeding browser bookmarks...');

  try {
    // Find a valid parent folder (Other Bookmarks / Unsorted)
    const tree = await browserAPI.bookmarks.getTree();
    const root = tree[0];
    // Firefox: "unfiled_____" | Chrome: second child of root is "Other Bookmarks"
    let parentId: string | undefined;
    if (root.children) {
      const unfiled = root.children.find(
        (n) => n.id === 'unfiled_____' || n.title === 'Other Bookmarks' || n.title === 'Unfiled Bookmarks',
      );
      parentId = unfiled?.id ?? root.children[root.children.length - 1]?.id;
    }

    const rootNode = await browserAPI.bookmarks.create({
      parentId,
      title: 'Kura Test Data ' + new Date().toISOString().slice(0, 10),
    });

    console.log('Created root folder:', rootNode.id);

    // 2. Create some subfolders with links
    const categories = [
      {
        title: 'Dev Resources Test',
        links: [
          { title: 'GitHub', url: 'https://github.com' },
          { title: 'MDN', url: 'https://developer.mozilla.org' },
          { title: 'Stack Overflow', url: 'https://stackoverflow.com' },
        ],
      },
      {
        title: 'News Test',
        links: [
          { title: 'Hacker News', url: 'https://news.ycombinator.com' },
          { title: 'The Verge', url: 'https://www.theverge.com' },
        ],
      },
      {
        title: 'Social Test',
        links: [
          { title: 'Twitter', url: 'https://twitter.com' },
          { title: 'Reddit', url: 'https://reddit.com' },
        ],
      },
    ];

    for (const cat of categories) {
      const folderNode = await browserAPI.bookmarks.create({
        parentId: rootNode.id,
        title: cat.title,
      });

      for (const link of cat.links) {
        await browserAPI.bookmarks.create({
          parentId: folderNode.id,
          title: link.title,
          url: link.url,
        });
      }
    }

    // 3. Add some loose links
    await browserAPI.bookmarks.create({
      parentId: rootNode.id,
      title: 'Google',
      url: 'https://google.com',
    });

    await browserAPI.bookmarks.create({
      parentId: rootNode.id,
      title: 'Kura Repo',
      url: 'https://github.com/florian-lefebvre/kura',
    });

    alert('Browser bookmarks seeded successfully! Check your bookmarks library.');
  } catch (err) {
    console.error('Error seeding bookmarks:', err);
    alert('Error seeding bookmarks: ' + String(err));
  }
}
