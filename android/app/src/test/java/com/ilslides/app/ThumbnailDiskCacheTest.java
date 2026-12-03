package com.ilslides.app;

import java.io.File;
import java.nio.file.Files;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;
import static org.junit.Assert.*;

public class ThumbnailDiskCacheTest {
    @Rule public TemporaryFolder temp=new TemporaryFolder();

    @Test public void reusesFilesAcrossSessionsAndEvictsTheLeastRecent() throws Exception {
        File directory=temp.newFolder();
        ThumbnailDiskCache cache=new ThumbnailDiskCache(directory,8);
        File first=cache.put("first",new byte[]{1,2,3,4});
        File second=cache.put("second",new byte[]{5,6,7,8});
        assertTrue(first.setLastModified(1_000));
        assertTrue(second.setLastModified(2_000));
        cache=new ThumbnailDiskCache(directory,8);
        assertEquals(first,cache.get("first"));
        cache.put("third",new byte[]{9,10,11,12});
        assertNull(cache.get("second"));
        assertArrayEquals(new byte[]{1,2,3,4},Files.readAllBytes(cache.get("first").toPath()));
    }

    @Test public void recreatesEntriesAfterAndroidRemovesCacheFiles() throws Exception {
        File directory=temp.newFolder();
        ThumbnailDiskCache cache=new ThumbnailDiskCache(directory,3);
        File file=cache.put("image",new byte[]{1,2,3});
        assertTrue(file.delete());
        assertTrue(directory.delete());
        assertNull(cache.get("image"));
        assertNull(cache.put("oversize",new byte[]{1,2,3,4}));
        assertEquals(file,cache.put("image",new byte[]{4,5,6}));
    }
}
